import { BrowserWindow, screen, desktopCapturer } from 'electron';
import path from 'node:path';
import { WindowState } from './WindowState';
import { windowPosition } from './WindowPosition';
import { windowBounds, WindowBounds } from './WindowBounds';
import { windowAnimator } from './WindowAnimator';

export class WindowManager {
  public win: BrowserWindow | null = null;
  public snipWin: BrowserWindow | null = null;
  public isPinned = false;
  private isSnipping = false;
  private state: WindowState = WindowState.HIDDEN;

  public createWindow(preloadPath: string, distPath: string, viteDevServerUrl?: string) {
    const primaryDisplay = screen.getPrimaryDisplay();
    
    // Ghost window covering primary display initially, bounds updated later
    this.win = new BrowserWindow({
      x: primaryDisplay.bounds.x,
      y: primaryDisplay.bounds.y,
      icon: path.join(process.env.VITE_PUBLIC as string, 'icon.png'),
      width: primaryDisplay.bounds.width,
      height: primaryDisplay.bounds.height,
      transparent: true,
      backgroundColor: '#00000000',
      frame: false,
      alwaysOnTop: true,
      resizable: false,
      skipTaskbar: true,
      hasShadow: false,
      webPreferences: {
        preload: preloadPath,
        sandbox: false,
        contextIsolation: true,
        nodeIntegration: false,
      },
      focusable: false, // Default to false for overlay mode (Translate)
    });

    this.win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    this.win.setAlwaysOnTop(true, 'screen-saver');
    
    this.win.on('blur', () => {
      if (this.isPinned) return;
      
      this.sendToMain('do-fade-out');
      setTimeout(() => {
        if (!this.win?.isFocused() && !this.isPinned) {
          this.hide();
        }
      }, 300);
    });

    this.win.webContents.on('console-message', (event, level, message, line, sourceId) => {
      console.log(`[Renderer] ${message}`);
    });

    if (viteDevServerUrl) {
      this.win.loadURL(viteDevServerUrl);
    } else {
      this.win.loadFile(path.join(distPath, 'index.html'));
    }
  }

  // Window API
  public showCenter(stealFocus: boolean = true) {
    if (!this.win) return;
    this.state = WindowState.CENTER;
    
    console.log('[WindowManager] showCenter called. stealFocus:', stealFocus);
    this.win.setOpacity(1); // RESTORE OPACITY
    
    const { x, y } = windowPosition.getCenterPosition(WindowBounds.NORMAL_WIDTH, WindowBounds.NORMAL_HEIGHT);
    windowAnimator.setBounds(this.win, { x, y, width: WindowBounds.NORMAL_WIDTH, height: WindowBounds.NORMAL_HEIGHT });
    
    if (stealFocus) {
      console.log('[WindowManager] Calling win.show() and win.focus()');
      this.win.show();
      this.win.focus();
    } else {
      console.log('[WindowManager] Calling win.showInactive() (opacity restored to 1)');
      this.win.setFocusable(false);
      this.win.showInactive();
      this.win.setAlwaysOnTop(true, 'screen-saver');
      this.win.moveTop();
    }
    windowAnimator.notifyRendererState(this.win, this.state);
  }

  public showNearCursor(stealFocus: boolean = true) {
    if (!this.win) return;
    this.state = WindowState.CURSOR;
    
    this.win.setOpacity(1); // RESTORE OPACITY
    
    const { x, y } = windowPosition.getCursorPosition(WindowBounds.NORMAL_WIDTH, WindowBounds.NORMAL_HEIGHT);
    windowAnimator.setBounds(this.win, { x, y, width: WindowBounds.NORMAL_WIDTH, height: WindowBounds.NORMAL_HEIGHT });
    
    if (stealFocus) {
      this.win.show();
      this.win.focus();
    } else {
      this.win.setFocusable(false);
      this.win.showInactive();
      this.win.setAlwaysOnTop(true, 'screen-saver');
      this.win.moveTop();
    }
    windowAnimator.notifyRendererState(this.win, this.state);
  }

  public showAtCursor(stealFocus: boolean = true) {
    // Alias to showNearCursor for backward compatibility with old code
    this.showNearCursor(stealFocus);
  }

  public expand() {
    if (!this.win || this.state === WindowState.EXPANDED) return;
    this.state = WindowState.EXPANDED;

    windowBounds.saveBounds(this.win);
    const { x, y } = windowPosition.getCenterPosition(WindowBounds.EXPANDED_WIDTH, WindowBounds.EXPANDED_HEIGHT);
    windowAnimator.setBounds(this.win, { x, y, width: WindowBounds.EXPANDED_WIDTH, height: WindowBounds.EXPANDED_HEIGHT });
    windowAnimator.notifyRendererState(this.win, this.state);
  }

  public collapse() {
    if (!this.win || this.state !== WindowState.EXPANDED) return;
    this.state = WindowState.CENTER; // Assuming reverting to center or cursor based on previous, keeping it simple as CENTER

    const lastBounds = windowBounds.getLastBounds();
    if (lastBounds) {
      windowAnimator.setBounds(this.win, lastBounds);
    } else {
      const { x, y } = windowPosition.getCenterPosition(WindowBounds.NORMAL_WIDTH, WindowBounds.NORMAL_HEIGHT);
      windowAnimator.setBounds(this.win, { x, y, width: WindowBounds.NORMAL_WIDTH, height: WindowBounds.NORMAL_HEIGHT });
    }
    windowAnimator.notifyRendererState(this.win, this.state);
  }

  public toggleSize() {
    if (this.state === WindowState.EXPANDED) {
      this.collapse();
    } else {
      this.expand();
    }
  }

  public hide() {
    if (this.win) {
      this.win.blur(); // Ép hệ điều hành trả lại Focus cho cửa sổ bên dưới
      this.win.setOpacity(0);
      this.win.setBounds({ x: -10000, y: -10000, width: 1, height: 1 });
      this.state = WindowState.HIDDEN;
      windowAnimator.notifyRendererState(this.win, this.state);
    }
  }

  public isVisibleState(): boolean {
    return this.state !== WindowState.HIDDEN;
  }

  // IPC and utilities
  public sendToMain(channel: string, ...args: any[]) {
    this.win?.webContents.send(channel, ...args);
  }

  // Removed sendToMiniPopup

  public closeSnipWin() {
    if (this.snipWin) {
      this.snipWin.close();
    }
  }

  public setFocusable(isFocusable: boolean) {
    if (this.win) {
      this.win.setFocusable(isFocusable);
      if (isFocusable) {
        this.win.focus();
      }
    }
  }

  public isPointInsideWindow(x: number, y: number): boolean {
    if (!this.win || !this.isVisibleState()) return false;
    const bounds = this.win.getBounds();
    return (
      x >= bounds.x &&
      x <= bounds.x + bounds.width &&
      y >= bounds.y &&
      y <= bounds.y + bounds.height
    );
  }

  // MiniPopup & Snipping logic omitted for brevity (keep as is)
  public async startSnipping(preloadPath: string, distPath: string, viteDevServerUrl?: string) {
    console.log('[WindowManager] startSnipping triggered! isSnipping:', this.isSnipping);
    if (this.isSnipping || this.snipWin) return;
    this.isSnipping = true;

    const cursorPoint = screen.getCursorScreenPoint();
    const currentDisplay = screen.getDisplayNearestPoint(cursorPoint);
    const { width, height } = currentDisplay.size;
    
    try {
      const sources = await desktopCapturer.getSources({ 
        types: ['screen'], 
        thumbnailSize: { width: 0, height: 0 } 
      });
      
      const source = sources.find(s => s.display_id === currentDisplay.id.toString()) || sources[0];
      const sourceId = source.id;

      this.snipWin = new BrowserWindow({
        x: currentDisplay.bounds.x,
        y: currentDisplay.bounds.y,
        width: currentDisplay.bounds.width,
        height: currentDisplay.bounds.height,
        fullscreen: true,
        frame: false,
        transparent: false,
        backgroundColor: '#000000',
        alwaysOnTop: true,
        skipTaskbar: true,
        enableLargerThanScreen: true,
        show: false,
        webPreferences: {
          preload: preloadPath,
          sandbox: false,
          contextIsolation: true,
          nodeIntegration: false
        }
      });

      if (viteDevServerUrl) {
        this.snipWin.loadURL(`${viteDevServerUrl}#/snip`);
      } else {
        this.snipWin.loadFile(path.join(distPath, 'index.html'), { hash: 'snip' });
      }

      this.snipWin.on('closed', () => { 
        this.snipWin = null;
        this.isSnipping = false;
      });
      
      this.snipWin.webContents.once('did-finish-load', () => {
        this.snipWin?.webContents.send('start-snipping', sourceId);
      });

      const ipcMain = require('electron').ipcMain;
      const readyHandler = () => {
        if (this.snipWin) {
          this.snipWin.show();
          this.snipWin.focus();
        }
      };
      
      ipcMain.once('snip-ready', readyHandler);
      this.snipWin.once('closed', () => ipcMain.removeListener('snip-ready', readyHandler));
    } catch (err) {
      console.error('[WindowManager] Failed to capture screen:', err);
      this.isSnipping = false;
    }
  }

  // Removed MiniPopup methods
}

export const windowManager = new WindowManager();
