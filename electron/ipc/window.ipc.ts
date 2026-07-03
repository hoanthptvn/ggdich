import { app, ipcMain, BrowserWindow } from 'electron';
import { windowManager } from '../managers/WindowManager';
import { mouseHookManager } from '../managers/MouseHookManager';
import { clipboardManager } from '../managers/ClipboardManager';

import { triggerGate } from '../managers/TriggerGate';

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
    triggerGate.setQuickTranslateEnabled(enabled);
  });

  ipcMain.on('copy-to-clipboard', (e, text) => {
    clipboardManager.writeText(text);
  });

  ipcMain.on('do-replace-text', async (_, textToPaste: string) => {
    mouseHookManager.cancelPendingTranslation();
    const isFocusable = windowManager.win?.isFocusable() || false;
    
    // Delegate to PasteManager's atomic single-shot transaction
    const { pasteManager } = await import('../managers/PasteManager');
    await pasteManager.executePaste(textToPaste, isFocusable);
  });

  ipcMain.on('set-focusable', (_, isFocusable: boolean) => {
    // console.log('[window.ipc] set-focusable received:', isFocusable);
    windowManager.setFocusable(isFocusable);
  });

  ipcMain.on('copy-text', (_, textToCopy: string) => {
    // console.log('[window.ipc] copy-text received, length:', textToCopy?.length);
    clipboardManager.writeText(textToCopy);
    
    setTimeout(() => {
      windowManager.hide();
      // console.log('[window.ipc] copy-text executed');
    }, 150);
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
