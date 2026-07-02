import { screen, BrowserWindow, Notification, clipboard } from 'electron';
import { createRequire } from 'node:module';
import { clipboardManager } from './ClipboardManager';
import { windowManager } from './WindowManager';

const require = createRequire(import.meta.url);
const { uIOhook, UiohookKey } = require('uiohook-napi');

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

export class MouseHookManager {
  private startX = 0;
  private startY = 0;
  private isDragging = false;
  private lastMouseUpTime = 0;
  private isCtrlDown = false;
  private isAltDown = false;
  private isShiftDown = false;
  private isWinDown = false;
  private suspendHookUntil = 0;
  private isSimulating = false;
  private isQuickTranslateEnabled = false;
  private mouseupTimeout: NodeJS.Timeout | null = null;
  private onTextSelectedCallback: ((text: string) => void) | null = null;
  private onDirectTranslateCallback: ((text: string) => void) | null = null;
  private onToggleAppCallback: (() => void) | null = null;
  private onStartSnippingCallback: (() => void) | null = null;
  private lastClickTime = 0;
  private selectionMaxX = 0;
  private selectionMaxY = 0;

  private userManuallyCopied = false;
  private lastSimulatedCopyTime = 0;

  constructor() {}

  public setOnTextSelected(callback: (text: string) => void) {
    this.onTextSelectedCallback = callback;
  }

  public setOnDirectTranslate(callback: (text: string) => void) {
    this.onDirectTranslateCallback = callback;
  }

  public setOnToggleApp(callback: () => void) {
    this.onToggleAppCallback = callback;
  }

  public setOnStartSnipping(callback: () => void) {
    this.onStartSnippingCallback = callback;
  }

  public setQuickTranslateEnabled(enabled: boolean) {
    this.isQuickTranslateEnabled = enabled;
  }

  public start() {

    uIOhook.on('keydown', (e: any) => {
      if (this.isSimulating) return;
      
      let isModifier = false;
      if (e.keycode === UiohookKey.Ctrl || e.keycode === UiohookKey.CtrlRight) {
        this.isCtrlDown = true;
        isModifier = true;
      }
      if (e.keycode === UiohookKey.Alt || e.keycode === UiohookKey.AltRight) {
        this.isAltDown = true;
        isModifier = true;
      }
      if (e.keycode === UiohookKey.Shift || e.keycode === UiohookKey.ShiftRight) {
        this.isShiftDown = true;
        isModifier = true;
      }
      if (e.keycode === UiohookKey.Meta || e.keycode === UiohookKey.MetaRight) {
        this.isWinDown = true;
        isModifier = true;
      }

      // HỦY BỎ LUỒNG DỊCH NGẦM NẾU NGƯỜI DÙNG BẤM PHÍM BẤT KỲ NGAY SAU KHI BÔI ĐEN
      // Điều này ngăn chặn việc giả lập Ctrl+C phá vỡ các phím tắt của họ (vd: Ctrl+T, Ctrl+F, đánh chữ...)
      if (!isModifier) {
        this.cancelPendingTranslation();
      }

      // Check if external snipping tool is activated (PrtScn or Win+Shift+S)
      if (e.keycode === UiohookKey.PrintScreen || e.keycode === 3639 || (this.isWinDown && this.isShiftDown && e.keycode === UiohookKey.S)) {
        this.suspendHookUntil = Date.now() + 15000; // Suspend for 15 seconds
        // Lập tức ẩn mọi popup để không cản trở chuột của Lightshot/Snipping Tool
        windowManager.hide();
        if (windowManager.miniPopupWin) {
          windowManager.hideMiniPopup();
        }
      }

      // If user presses Escape, Enter, or Ctrl+C, abort suspension
      if (e.keycode === UiohookKey.Escape || e.keycode === UiohookKey.Enter || (this.isCtrlDown && e.keycode === UiohookKey.C)) {
        this.suspendHookUntil = 0;
      }

      // Detect if user manually copies (pressing Ctrl+C)
      if (this.isCtrlDown && e.keycode === UiohookKey.C) {
        this.userManuallyCopied = true;
      }

      // Handle custom hotkeys (Alt + Z)
      if (this.isAltDown && !this.isCtrlDown && !this.isShiftDown && !this.isWinDown) {
        if (e.keycode === UiohookKey.Z) {
          if (this.onToggleAppCallback) {
            this.onToggleAppCallback();
          }
        }
      }
    });

    uIOhook.on('keyup', (e: any) => {
      if (this.isSimulating) return;

      if (e.keycode === UiohookKey.Ctrl || e.keycode === UiohookKey.CtrlRight) {
        this.isCtrlDown = false;
      }
      if (e.keycode === UiohookKey.Alt || e.keycode === UiohookKey.AltRight) {
        this.isAltDown = false;
      }
      if (e.keycode === UiohookKey.Shift || e.keycode === UiohookKey.ShiftRight) {
        this.isShiftDown = false;
      }
      if (e.keycode === UiohookKey.Meta || e.keycode === UiohookKey.MetaRight) {
        this.isWinDown = false;
      }
    });

    uIOhook.on('mousedown', (e: any) => {
      if (e.button === 1) { // Left click
        const cursor = screen.getCursorScreenPoint();
        
        // Nếu click bắt đầu từ bên trong app, ta không coi đây là thao tác bôi đen ngoài màn hình
        if (windowManager.isPointInsideWindow(cursor.x, cursor.y)) {
          this.isDragging = false;
          return;
        }

        // Ẩn app nếu click ra ngoài (mô phỏng hành vi blur bị mất do focusable=false)
        if (windowManager.win && windowManager.win.isVisible() && !windowManager.isPinned) {
          windowManager.win.webContents.send('do-fade-out');
          setTimeout(() => {
            if (!windowManager.isPinned) {
              windowManager.hide();
            }
          }, 300);
        }

        this.startX = e.x;
        this.startY = e.y;
        this.isDragging = true;
      }
    });

    uIOhook.on('mouseup', (e: any) => {
      if (e.button === 1 && this.isDragging) {
        this.isDragging = false;
        
        // Bỏ qua nếu Snipping Tool đang bật
        if (windowManager.snipWin && windowManager.snipWin.isVisible()) {
          return;
        }

        // Bỏ qua nếu người dùng đang bôi đen chữ BÊN TRONG cửa sổ dịch của app
        const cursor = screen.getCursorScreenPoint();
        if (windowManager.isPointInsideWindow(cursor.x, cursor.y)) {
          return;
        }

        const dx = Math.abs(e.x - this.startX);
        const dy = Math.abs(e.y - this.startY);
        const distance = Math.hypot(dx, dy);
        
        this.selectionMaxX = Math.max(e.x, this.startX);
        this.selectionMaxY = Math.max(e.y, this.startY) + 15; // Offset 15px down
        
        const now = Date.now();
        const isDoubleClick = (now - this.lastClickTime < 500) && (distance <= 10);
        this.lastClickTime = now;
        
        // Nếu vừa dùng Lightshot hoặc Win+Shift+S (đang bị suspend), bỏ qua không copy!
        if (now < this.suspendHookUntil) {
           return;
        }

        if (distance > 10 || isDoubleClick) {
          // Người dùng đã bôi đen ngoài app, dịch luôn
          this.userManuallyCopied = false; // Reset flag
          this.triggerTranslationFlow();
        }
      }
    });

    uIOhook.start();
  }

  public stop() {
    uIOhook.stop();
  }

  public safePaste() {
    this.isSimulating = true;
    setTimeout(() => {
      // Force release all modifiers before pasting
      if (this.isCtrlDown) uIOhook.keyToggle(UiohookKey.Ctrl, 'up');
      if (this.isAltDown) uIOhook.keyToggle(UiohookKey.Alt, 'up');
      if (this.isShiftDown) uIOhook.keyToggle(UiohookKey.Shift, 'up');
      
      // Use the proven atomic keyTap from uiohook-napi
      uIOhook.keyTap(UiohookKey.V, [UiohookKey.Ctrl]);
      
      setTimeout(() => {
        this.isSimulating = false;
      }, 150);
    }, 50);
  }

  private isAppFocused(): boolean {
    const win = windowManager.win;
    return !!(win && win.isFocused());
  }

  private triggerTranslationFlow() {
    if (this.isAppFocused()) return;
    
    if (this.mouseupTimeout) clearTimeout(this.mouseupTimeout);
    
    this.mouseupTimeout = setTimeout(() => {
      this.enqueue(async () => {
        console.log('[MouseHook] triggerTranslationFlow started');
        this.isSimulating = true;
        try {
          clipboardManager.backup();
          clipboardManager.clear();
          console.log('[MouseHook] Clipboard cleared, simulating Ctrl+C');

          // Force release Alt before copying so OS doesn't see Ctrl+Alt+C
          if (this.isAltDown) {
            uIOhook.keyToggle(UiohookKey.Alt, 'up');
          }

          // Use atomic keyTap to prevent OS Ctrl key from getting stuck
          this.lastSimulatedCopyTime = Date.now();
          uIOhook.keyTap(UiohookKey.C, [UiohookKey.Ctrl]);
          
          // Cần phải giải phóng isSimulating để bắt được thao tác Ctrl+C thực tế của user trong 250ms delay!
          this.isSimulating = false; 
          
          await delay(250); // Tăng delay lên 250ms
              
          const newClipboardText = clipboardManager.readText();
          console.log('[MouseHook] Read clipboard:', newClipboardText);
          
          if (!this.userManuallyCopied) {
            clipboardManager.restore();
          } else {
            console.log('[MouseHook] User manually copied, skipped clipboard restore');
          }
          
          if (!newClipboardText || newClipboardText.trim() === '') {
            return;
          }

          // Trigger API immediately from Main Process
          import('../services/TranslationEngine').then(({ translationEngine }) => {
             translationEngine.translateText(
               newClipboardText, 
               translationEngine.currentSourceLang, 
               translationEngine.currentTargetLang, 
               0
             );
          });
          
          if (this.onTextSelectedCallback) {
            this.onTextSelectedCallback(newClipboardText);
          }
          
          const cleanText = this.sanitizeText(newClipboardText);
          if (!cleanText) return;
          
          console.log('[MouseHook] Text selected length:', cleanText.length);
          if (this.onDirectTranslateCallback) {
            this.onDirectTranslateCallback(cleanText);
          }
        } catch (err) {
          console.error('[MouseHook] Error in flow:', err);
        } finally {
          this.isSimulating = false;
          // Fix desynced Ctrl state in case user physically released it while simulating
          this.isCtrlDown = false; 
          this.isAltDown = false;
        }
      });
    }, 150);
  }
  private selectionTimeout: NodeJS.Timeout | null = null;
  private clipboardQueue: Promise<any> = Promise.resolve();

  // Hủy bỏ bất kỳ lệnh dịch ngầm nào đang chờ xử lý (do xung đột click chuột)
  public cancelPendingTranslation() {
    if (this.mouseupTimeout) {
      clearTimeout(this.mouseupTimeout);
      this.mouseupTimeout = null;
    }
    if (this.selectionTimeout) {
      clearTimeout(this.selectionTimeout);
      this.selectionTimeout = null;
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.clipboardQueue.then(task).catch(task);
    this.clipboardQueue = next.catch(() => {});
    return next;
  }

  // Removed triggerMiniPopupFromSelection

  private sanitizeText(rawText: string): string {
    if (!rawText) return '';
    
    // 1. Giới hạn độ dài (chống tràn RAM hoặc tấn công Payload Too Large vào API)
    const MAX_LENGTH = 3000;
    let safeText = rawText;
    
    if (safeText.length > MAX_LENGTH) {
      safeText = safeText.substring(0, MAX_LENGTH) + '\n\n[...Đoạn văn bản quá dài đã bị hệ thống cắt bớt để đảm bảo an toàn...]';
    }
      
    // 2. Loại bỏ các ký tự điều khiển nguy hiểm (Control Characters)
    // Ngăn chặn các đoạn mã rác hoặc ký tự tàng hình gây lỗi UI hoặc IPC
    safeText = safeText.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    
    return safeText.trim();
  }
}

export const mouseHookManager = new MouseHookManager();
