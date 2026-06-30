import { ipcMain, BrowserWindow } from 'electron';
import { windowManager } from '../managers/WindowManager';
import { mouseHookManager } from '../managers/MouseHookManager';
import { clipboardManager } from '../managers/ClipboardManager';
import { uIOhook, UiohookKey } from 'uiohook-napi';

export function registerWindowIpc() {
  ipcMain.on('hide-window', () => {
    windowManager.hide();
  });

  ipcMain.on('toggle-pin', (e, isPinned: boolean) => {
    windowManager.isPinned = isPinned;
  });

  ipcMain.on('edit-mode-ready', () => {
    windowManager.showAtCursor();
  });

  ipcMain.on('resize-window', (e, width, height) => {
    if (windowManager.win) {
      windowManager.win.setContentSize(Math.round(width), Math.round(height), true);
    }
  });

  ipcMain.on('minimize-window', () => {
    const win = windowManager.win;
    if (win) win.minimize();
  });

  ipcMain.on('maximize-window', () => {
    const win = windowManager.win;
    if (win) {
      // Ẩn tạm thời window để che giấu lỗi nháy đen (Flicker) của Windows 11 Acrylic khi bị thay đổi kích thước đột ngột
      win.setOpacity(0);
      
      setTimeout(() => {
        const { screen } = require('electron');
        const display = screen.getDisplayMatching(win.getBounds());
        
        const bounds = win.getBounds();
        const isCustomMaximized = bounds.width >= display.workArea.width * 0.9;
        
        if (isCustomMaximized) {
          // Restore to previous bounds
          if (previousBounds) {
            win.setBounds(previousBounds);
          } else {
            win.setSize(600, 338);
            win.center();
          }
        } else {
          // Save bounds before maximizing
          previousBounds = win.getBounds();
          
          // Custom Maximize (100% of screen work area)
          const maxWidth = display.workArea.width;
          const maxHeight = display.workArea.height;
          
          win.setBounds({ x: display.workArea.x, y: display.workArea.y, width: maxWidth, height: maxHeight });
        }
        
        // Hiện lại window sau khi Windows đã vẽ xong lớp kính mờ ở kích thước mới
        setTimeout(() => {
          win.setOpacity(1);
        }, 80);
      }, 10);
    }
  });

  ipcMain.on('quit-app', () => {
    app.quit();
  });

  ipcMain.on('set-quick-translate', (e, enabled: boolean) => {
    mouseHookManager.setQuickTranslateEnabled(enabled);
  });

  ipcMain.on('copy-to-clipboard', (e, text) => {
    clipboardManager.writeText(text);
  });

  ipcMain.on('do-replace-text', (e, textToPaste) => {
    console.log('[window.ipc] do-replace-text received, length:', textToPaste?.length);
    mouseHookManager.cancelPendingTranslation();
    clipboardManager.writeText(textToPaste);
    windowManager.hide();
    console.log('[window.ipc] do-replace-text executed');
    
    // Đợi 200ms để Chrome nhận lại Focus, sau đó gọi safePaste
    console.log('[window.ipc] Executing safePaste (Ctrl+V)...');
    setTimeout(() => {
      mouseHookManager.safePaste();
    }, 200);
  });

  ipcMain.on('copy-text', (e, textToCopy) => {
    console.log('[window.ipc] copy-text received, length:', textToCopy?.length);
    mouseHookManager.cancelPendingTranslation();
    clipboardManager.writeText(textToCopy);
    windowManager.hide();
    console.log('[window.ipc] copy-text executed');
  });

  ipcMain.on('snip-result', (e, croppedBase64) => {
    windowManager.closeSnipWin();
    
    if (croppedBase64) {
      windowManager.showAtCursor();
      windowManager.sendToMain('translation-request-image', croppedBase64);
    }
  });

  ipcMain.on('close-mini-popup', () => {
    windowManager.hideMiniPopup();
  });

  ipcMain.on('translate-mini-popup', (e, text) => {
    windowManager.hideMiniPopup();
    if (text) {
      windowManager.showAtCursor();
      windowManager.sendToMain('translation-request', text);
    }
  });

  ipcMain.handle('get-edge-tts', async (e, text: string, isVietnamese: boolean) => {
    try {
      const { edgeTtsManager } = await import('../managers/EdgeTtsManager');
      return await edgeTtsManager.getAudioBase64(text, isVietnamese);
    } catch (error: any) {
      console.error('[window.ipc.ts] get-edge-tts failed:', error);
      throw error;
    }
  });
}
