import { BrowserWindow } from 'electron';

export class WindowBounds {
  // Thực tế UI là 650x366, cần cộng thêm 50px width và 54px height cho Box Shadow
  public static readonly NORMAL_WIDTH = 700; 
  public static readonly NORMAL_HEIGHT = 420; 
  public static readonly EXPANDED_WIDTH = 1030; 
  public static readonly EXPANDED_HEIGHT = 604;

  private lastBounds: Electron.Rectangle | null = null;

  public saveBounds(win: BrowserWindow) {
    if (win) {
      this.lastBounds = win.getBounds();
    }
  }

  public getLastBounds(): Electron.Rectangle | null {
    return this.lastBounds;
  }

  public clearBounds() {
    this.lastBounds = null;
  }
}

export const windowBounds = new WindowBounds();
