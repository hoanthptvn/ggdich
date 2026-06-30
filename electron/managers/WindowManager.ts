import { BrowserWindow, screen, desktopCapturer } from 'electron';
import path from 'node:path';

export class WindowManager {
  public win: BrowserWindow | null = null;
  public snipWin: BrowserWindow | null = null;
  public miniPopupWin: BrowserWindow | null = null;
  public isPinned = false;
  private isSnipping = false;

  public createWindow(preloadPath: string, distPath: string, viteDevServerUrl?: string) {
    const primaryDisplay = screen.getPrimaryDisplay();
    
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
    });

    // No ignore mouse events: background will capture clicks
    this.win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    this.win.setAlwaysOnTop(true, 'screen-saver');
    
    this.win.on('blur', () => {
      if (this.isPinned) return;
      
      this.sendToMain('do-fade-out');
      // Wait for 300ms CSS fade-out before hiding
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

  public async startSnipping(preloadPath: string, distPath: string, viteDevServerUrl?: string) {
    console.log('[WindowManager] startSnipping triggered! isSnipping:', this.isSnipping);
    if (this.isSnipping || this.snipWin) return;
    this.isSnipping = true;

    const cursorPoint = screen.getCursorScreenPoint();
    const currentDisplay = screen.getDisplayNearestPoint(cursorPoint);
    const { width, height } = currentDisplay.size;
    
    // Prevent AMD GPU crash by limiting thumbnail size to 1080p
    const maxWidth = Math.min(width, 1920);
    const maxHeight = Math.min(height, 1080);

    try {
      console.log('[WindowManager] Requesting desktopCapturer for sourceId...');
      
      const sources = await desktopCapturer.getSources({ 
        types: ['screen'], 
        thumbnailSize: { width: 0, height: 0 } // Zero allocation for thumbnail
      });
      
      console.log('[WindowManager] desktopCapturer Success. Sources:', sources.length);
      
      const source = sources.find(s => s.display_id === currentDisplay.id.toString()) || sources[0];
      const sourceId = source.id;

      console.log('[WindowManager] Creating Snipping Window...');
      
      this.snipWin = new BrowserWindow({
        x: currentDisplay.bounds.x,
        y: currentDisplay.bounds.y,
        width: currentDisplay.bounds.width,
        height: currentDisplay.bounds.height,
        fullscreen: true,
        frame: false,
        transparent: false, // Fix AMD direct_composition bug
        backgroundColor: '#000000',
        alwaysOnTop: true,
        skipTaskbar: true,
        enableLargerThanScreen: true,
        show: false, // Don't show immediately to prevent flash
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
        console.log('[WindowManager] Snipping window closed.');
      });
      
      this.snipWin.webContents.once('did-finish-load', () => {
        // Không gọi show() ở đây! Để WebRTC chụp ảnh màn hình hiện tại trước.
        this.snipWin?.webContents.send('start-snipping', sourceId);
        console.log('[WindowManager] Snipping started with sourceId:', sourceId);
      });

      const ipcMain = require('electron').ipcMain;
      const readyHandler = () => {
        if (this.snipWin) {
          this.snipWin.show(); // Chụp xong mới hiện màn hình đen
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

  public hide() {
    this.win?.hide();
  }

  public showAtCursor() {
    if (!this.win) return;
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor);
    
    // Đảm bảo Ghost Window bao phủ toàn bộ màn hình hiện tại
    this.win.setBounds({
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height
    });

    // Tính toán tọa độ tương đối so với màn hình hiện tại (hiện sát con trỏ chuột)
    const relX = cursor.x - display.bounds.x + 5;
    const relY = cursor.y - display.bounds.y + 10;
    this.sendToMain('update-position', { x: relX, y: relY });

    this.win.showInactive();
  }

  public sendToMain(channel: string, ...args: any[]) {
    this.win?.webContents.send(channel, ...args);
  }

  public sendToMiniPopup(channel: string, ...args: any[]) {
    this.miniPopupWin?.webContents.send(channel, ...args);
  }

  public closeSnipWin() {
    if (this.snipWin) {
      this.snipWin.close();
    }
  }

  public createMiniPopupWin(preloadPath: string, distPath: string, viteDevServerUrl?: string) {
    this.miniPopupWin = new BrowserWindow({
      width: 75,
      height: 36,
      frame: false,
      focusable: false, // Ngăn chặn MiniPopup cướp Focus của Chrome
      transparent: true,
      backgroundColor: '#00000000',
      skipTaskbar: true,
      resizable: false,
      show: false,
      webPreferences: {
        preload: preloadPath,
        sandbox: false,
        contextIsolation: true,
        nodeIntegration: false,
      }
    });
    
    this.miniPopupWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    this.miniPopupWin.setAlwaysOnTop(true, 'screen-saver');
    
    // Auto hide when losing focus
    this.miniPopupWin.on('blur', () => {
      this.hideMiniPopup();
    });

    if (viteDevServerUrl) {
      this.miniPopupWin.loadURL(`${viteDevServerUrl}#/mini-popup`);
    } else {
      this.miniPopupWin.loadFile(path.join(distPath, 'index.html'), { hash: 'mini-popup' });
    }
  }

  public showMiniPopup(text: string, targetX?: number, targetY?: number) {
    if (!this.miniPopupWin) return;
    
    // Sử dụng tọa độ thực tế từ OS thay vì raw pixel của uIOhook để tránh lỗi scale DPI
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor);
    const winBounds = this.miniPopupWin.getBounds();
    
    // Đặt MiniPopup tại vị trí mà người dùng nhấp chuột (hoặc fallback là con trỏ chuột nếu không truyền)
    let finalX = (targetX !== undefined ? targetX : cursor.x) + 5;
    let finalY = (targetY !== undefined ? targetY : cursor.y) + 10;
    
    // Đảm bảo không bao giờ bị lấp bởi các viền màn hình
    if (finalX + winBounds.width > display.bounds.x + display.bounds.width) {
      finalX = display.bounds.x + display.bounds.width - winBounds.width - 10;
    }
    if (finalY + winBounds.height > display.bounds.y + display.bounds.height) {
      finalY = display.bounds.y + display.bounds.height - winBounds.height - 10;
    }
    if (finalX < display.bounds.x) {
      finalX = display.bounds.x + 10;
    }
    if (finalY < display.bounds.y) {
      finalY = display.bounds.y + 10;
    }
    
    this.miniPopupWin.setPosition(Math.round(finalX), Math.round(finalY));
    this.miniPopupWin.showInactive(); // Show without stealing focus
    
    // Send the selected text to it
    this.sendToMiniPopup('mini-popup-data', text);
  }

  public hideMiniPopup() {
    if (this.miniPopupWin) {
      this.miniPopupWin.hide();
    }
  }
}

export const windowManager = new WindowManager();
