import { createRequire } from 'node:module';
import { clipboardManager } from './ClipboardManager';
import { windowManager } from './WindowManager';

const require = createRequire(import.meta.url);
const { uIOhook, UiohookKey } = require('uiohook-napi');

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

export class PasteManager {
  private isExecuting = false;

  public async executePaste(text: string, isFocusable: boolean) {
    if (this.isExecuting) return;
    this.isExecuting = true;

    try {
      // PREPARE: Write to clipboard and wait for OS clipboard propagation
      clipboardManager.writeText(text);
      await delay(20);

      // FOCUS_SYNC: Hide popup if needed and wait for OS to transfer focus back to target app
      if (isFocusable) {
        if (windowManager.win && windowManager.win.isVisible()) {
          windowManager.win.webContents.send('do-fade-out');
          // Give React a tiny window to render the fade-out before hiding (optional, but harmless)
          await delay(30); 
          windowManager.hide();
          windowManager.win.webContents.send('hide-translation-done');
        }
      }
      
      // Wait for OS window focus transfer
      await delay(50);

      // EXECUTE: Flush modifiers to prevent hotkey capture bugs (e.g. Ctrl+Shift+V)
      this.flushModifiersHard();
      await delay(10);
      
      // Atomic Ctrl+V
      uIOhook.keyTap(UiohookKey.V, [UiohookKey.Ctrl]);
      
      // Give the OS a moment to process the keyTap before releasing lock
      await delay(20);
      
      // Cleanup: hide instantly if it was Translate tab (isFocusable = false)
      if (!isFocusable) {
        windowManager.hide();
      }
    } catch (error) {
      console.error('[PasteManager] Failed to execute paste:', error);
    } finally {
      this.isExecuting = false;
    }
  }

  private flushModifiersHard() {
    uIOhook.keyToggle(UiohookKey.Ctrl, 'up');
    uIOhook.keyToggle(UiohookKey.Alt, 'up');
    uIOhook.keyToggle(UiohookKey.Shift, 'up');
    uIOhook.keyToggle(UiohookKey.Meta, 'up');
  }
}

export const pasteManager = new PasteManager();
