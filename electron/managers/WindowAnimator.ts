import { BrowserWindow } from 'electron';

export class WindowAnimator {
  /**
   * Instant resize for the BrowserWindow, letting GSAP in the Renderer handle the visual transition.
   */
  public setBounds(win: BrowserWindow, bounds: Partial<Electron.Rectangle>) {
    if (!win) return;
    win.setBounds(bounds);
  }

  public notifyRendererState(win: BrowserWindow, state: string) {
    if (!win) return;
    win.webContents.send('window-state-changed', state);
  }
}

export const windowAnimator = new WindowAnimator();
