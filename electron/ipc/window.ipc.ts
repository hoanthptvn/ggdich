import { app, ipcMain, BrowserWindow } from 'electron';
import { windowManager } from '../managers/WindowManager';
import { mouseHookManager } from '../managers/MouseHookManager';
import { clipboardManager } from '../managers/ClipboardManager';

export function registerWindowIpc() {
  ipcMain.on('hide-window', () => {
    windowManager.hide();
  });

  ipcMain.on('toggle-pin', (e, isPinned: boolean) => {
    windowManager.isPinned = isPinned;
  });

  ipcMain.on('edit-mode-ready', () => {
    windowManager.showCenter();
  });

  ipcMain.on('resize-window', (e, width, height) => {
    // Legacy resize via ResizeObserver from React. 
    // This may be removed later if we fully rely on Main process state.
    if (windowManager.win) {
      windowManager.win.setContentSize(Math.round(width), Math.round(height), true);
    }
  });

  ipcMain.on('minimize-window', () => {
    const win = windowManager.win;
    if (win) win.minimize();
  });

  ipcMain.on('maximize-window', () => {
    windowManager.toggleSize();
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
    
    if (windowManager.win?.isFocusable()) {
      // Edit tab: The window stole OS focus. We MUST hide/blur it first so the target app regains focus.
      console.log('[window.ipc] Window is focusable (Edit tab). Hiding first, then pasting...');
      windowManager.win?.blur();
      windowManager.hide();
      setTimeout(() => {
        mouseHookManager.safePaste();
      }, 150);
    } else {
      // Translate tab: Window was never focusable, target app never lost focus. Paste instantly.
      console.log('[window.ipc] Window is not focusable (Translate tab). Pasting instantly...');
      mouseHookManager.safePaste();
      setTimeout(() => {
        windowManager.hide();
      }, 150);
    }
  });

  ipcMain.on('set-focusable', (e, isFocusable: boolean) => {
    console.log('[window.ipc] set-focusable received:', isFocusable);
    windowManager.setFocusable(isFocusable);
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
      windowManager.showCenter();
      windowManager.sendToMain('translation-request-image', croppedBase64);
    }
  });

  // Removed mini popup IPCs

  ipcMain.handle('get-edge-tts', async (e, text: string, langCode: string) => {
    try {
      const { edgeTtsManager } = await import('../managers/EdgeTtsManager');
      return await edgeTtsManager.getAudioBase64(text, langCode);
    } catch (error: any) {
      console.error('[window.ipc.ts] get-edge-tts failed:', error);
      throw error;
    }
  });
}
