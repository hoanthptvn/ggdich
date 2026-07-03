import { screen, BrowserWindow, Notification, clipboard } from 'electron';
import { createRequire } from 'node:module';
import { clipboardManager } from './ClipboardManager';
import { windowManager } from './WindowManager';

import { uIOhook, UiohookKey } from 'uiohook-napi';

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

import { EventEmitter } from 'node:events';

export class MouseHookManager extends EventEmitter {
  private isCtrlDown = false;
  private isAltDown = false;
  private isShiftDown = false;
  private isWinDown = false;
  private onToggleAppCallback: (() => void) | null = null;
  private onStartSnippingCallback: (() => void) | null = null;

  private mouseDownPos: { x: number, y: number } | null = null;
  private isHighlighting = false;
  private suspendHookUntil = 0;
  private isSimulating = false;

  constructor() {
    super();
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

      // Check if external snipping tool is activated (PrtScn or Win+Shift+S)
      if (e.keycode === UiohookKey.PrintScreen || e.keycode === 3639 || (this.isWinDown && this.isShiftDown && e.keycode === UiohookKey.S)) {
        this.suspendHookUntil = Date.now() + 15000; // Suspend for 15 seconds
        // Lập tức ẩn mọi popup để không cản trở chuột của Lightshot/Snipping Tool
        windowManager.hide();
        if (windowManager.miniPopupWin) {
          windowManager.hideMiniPopup();
        }
        // Phát sự kiện bắt đầu snip
        this.emit('start-snipping');
      }

      // If user presses Escape, Enter, or Ctrl+C, abort suspension
      if (e.keycode === UiohookKey.Escape || e.keycode === UiohookKey.Enter || (this.isCtrlDown && e.keycode === UiohookKey.C)) {
        this.suspendHookUntil = 0;
      }

      // PASSIVE OBSERVER: Detect if user manually copies (pressing Ctrl+C) (FAST PATH)
      if (this.isCtrlDown && e.keycode === UiohookKey.C) {
        (async () => {
          try {
            await delay(50); // Give OS a tiny moment to write to clipboard
            const text = clipboardManager.readText();
            if (text && text.trim().length > 0) {
              this.emit('fast-path-copy', text);
            }
          } catch (error) {
             console.error('[MouseHookManager] Fast path clipboard read error:', error);
          }
        })();
      }

      // EXPLICIT INTENT: Handle custom hotkeys (Alt + Z)
      if (this.isAltDown && !this.isCtrlDown && !this.isShiftDown && !this.isWinDown) {
          if (e.keycode === UiohookKey.Z) {
            const text = clipboardManager.readText();
            if (text && text.trim().length > 0) {
              this.emit('explicit-translate', text);
            }
          }
          // Legacy toggle app (Alt+X)
          if (e.keycode === UiohookKey.X) {
            this.emit('toggle-app');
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
        this.mouseDownPos = { x: e.x, y: e.y };
        this.isHighlighting = true;
        
        const cursor = screen.getCursorScreenPoint();
        
        // Ẩn app nếu click ra ngoài (mô phỏng hành vi blur bị mất do focusable=false)
        if (!windowManager.isPointInsideWindow(cursor.x, cursor.y)) {
          if (windowManager.win && windowManager.isVisibleState() && !windowManager.isPinned) {
            windowManager.win.webContents.send('do-fade-out');
            setTimeout(() => {
              if (!windowManager.isPinned) {
                windowManager.hide();
              }
            }, 300);
          }
        } else {
          // KHÔNG cho phép trigger dịch nếu click bắt đầu từ BÊN TRONG popup!
          this.isHighlighting = false; // Vô hiệu hóa việc tracking bôi đen
        }
      }
    });

    uIOhook.on('mouseup', (e: any) => {
      if (e.button === 1 && this.isHighlighting && this.mouseDownPos) {
        this.isHighlighting = false;
        
        // Tính khoảng cách kéo chuột
        const dx = e.x - this.mouseDownPos.x;
        const dy = e.y - this.mouseDownPos.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        // Nếu kéo chuột xa hơn 10px -> Hành động bôi đen
        if (distance > 10) {
          if (this.isSimulating) return; // Prevent double trigger within the delay window
          
          console.log('[MouseHookManager] Mouse drag detected, waiting for OS selection commit...');
          
          // Set simulating true IMMEDIATELY to prevent overlapping double-triggers
          this.isSimulating = true;
          
          // FIX 1: OS SELECTION DELAY BUFFER
          // Chờ 100ms để Chrome/Word hoàn tất việc commit selection buffer
          setTimeout(() => {
            console.log('[MouseHookManager] Firing simulated Ctrl+C');
            uIOhook.keyTap(UiohookKey.C, [UiohookKey.Ctrl]);
            setTimeout(() => {
              this.isSimulating = false;
            }, 100);
          }, 100);
        }
        
        this.mouseDownPos = null;
      }
    });

    uIOhook.start();
  }

  public stop() {
    uIOhook.stop();
  }

  // Hủy bỏ bất kỳ lệnh dịch ngầm nào đang chờ xử lý (do xung đột click chuột)
  public cancelPendingTranslation() {
    // Left empty for compatibility if called elsewhere, as we no longer have pending timeouts
  }
}

export const mouseHookManager = new MouseHookManager();
