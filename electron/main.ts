import { app, session, Tray, Menu, globalShortcut } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setGlobalDispatcher, Agent } from 'undici';

// Enable HTTP Keep-Alive and Connection Pooling for extremely fast API requests
setGlobalDispatcher(new Agent({
  keepAliveTimeout: 120000,
  keepAliveMaxTimeout: 150000,
  pipelining: 10,
  connections: 50
}));

import { windowManager } from './managers/WindowManager';
import { mouseHookManager } from './managers/MouseHookManager';
import { clipboardManager } from './managers/ClipboardManager';
import { registerWindowIpc } from './ipc/window.ipc';
import { registerTranslationIpc } from './ipc/translation.ipc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.DIST = path.join(__dirname, '../dist');
process.env.VITE_PUBLIC = app.isPackaged ? process.env.DIST : path.join(process.env.DIST, '../public');

const preloadPath = path.join(__dirname, 'preload.mjs');
const distPath = process.env.DIST;
const viteDevServerUrl = process.env['VITE_DEV_SERVER_URL'];

let tray: Tray | null = null;

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    if (windowManager.win) {
      windowManager.showAtCursor();
    }
  });

  app.whenReady().then(() => {
  // 0. Cấp quyền Camera/Screen cho WebRTC (Rất quan trọng để SnippingTool không bị màn hình đen)
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media') {
      callback(true);
    } else {
      callback(false);
    }
  });
  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    return permission === 'media';
  });

  // 1. Khởi tạo System Tray Icon (Giúp người dùng biết app đang chạy)
  const iconPath = path.join(process.env.VITE_PUBLIC as string, 'icon.png');
  const { nativeImage } = require('electron');
  const trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  
  tray = new Tray(trayIcon);
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Work From Home', enabled: false },
    { type: 'separator' },
    { label: 'Thoát', click: () => app.quit() }
  ]);
  tray.setToolTip('Work From Home đang chạy ngầm');
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (windowManager.win && windowManager.win.getBounds().x < -1000) {
      windowManager.sendToMain('prepare-edit-mode');
    }
  });

  // 2. Register IPCs
  registerWindowIpc();
  registerTranslationIpc();

  // 3. Khởi tạo UI Window
  windowManager.createWindow(preloadPath, distPath, viteDevServerUrl);
  windowManager.createMiniPopupWin(preloadPath, distPath, viteDevServerUrl);

  // Xử lý xung đột Phím tắt
  const shortcutRegistered = globalShortcut.register('CommandOrControl+Alt+X', () => {
    windowManager.startSnipping(preloadPath, distPath, viteDevServerUrl);
  });
  
  if (!shortcutRegistered) {
    console.warn('[main.ts] Ctrl+Alt+X is already registered by another app (e.g. Zalo).');
    setTimeout(() => {
      windowManager.sendToMain('shortcut-failed', 'Phím tắt Ctrl+Alt+X đang bị ứng dụng khác (ví dụ Zalo) chiếm giữ. Vui lòng tắt phím tắt của Zalo hoặc thay đổi phím tắt trong phần cài đặt.');
    }, 3000);
  }

  // 3. Khởi tạo Mouse Hook & Hotkeys (tự động dịch bôi đen & phím tắt)
  mouseHookManager.setOnTextSelected((text) => {
    windowManager.showMiniPopup(text);
  });

  mouseHookManager.setOnDirectTranslate((text) => {
    windowManager.hideMiniPopup();
    windowManager.showAtCursor();
    windowManager.sendToMain('translation-request', text);
  });

  mouseHookManager.setOnToggleApp(() => {
    const win = windowManager.win;
    if (win) {
      if (win.isVisible()) {
        windowManager.hide();
      } else {
        windowManager.showAtCursor();
        const textToTranslate = clipboardManager.readText();
        if (textToTranslate && textToTranslate.trim().length > 0) {
          windowManager.sendToMain('translation-request', textToTranslate);
        }
      }
    }
  });

  mouseHookManager.start();
  });
} // Close else block

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  mouseHookManager.stop();
});
