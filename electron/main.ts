import { app, session, Tray, Menu, globalShortcut, ipcMain } from 'electron';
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

import { dbManager } from './database/Database';
import { scheduleHealthMonitor } from './services/BackgroundScheduler';

import { windowManager } from './managers/WindowManager';
import { mouseHookManager } from './managers/MouseHookManager';
import { clipboardManager } from './managers/ClipboardManager';
import { clipboardObserver } from './managers/ClipboardObserver';
import { triggerGate } from './managers/TriggerGate';
import { registerWindowIpc } from './ipc/window.ipc';
import { registerTranslationIpc } from './ipc/translation.ipc';
import { translationEngine } from './services/TranslationEngine';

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
    { label: 'Work', enabled: false },
    { type: 'separator' },
    { label: 'Cấu hình API Key', click: () => { windowManager.showConfigWindow() } },
    { label: 'Thoát', click: () => { app.quit() } }
  ]);
  tray.setToolTip('Work đang chạy ngầm');
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (windowManager.win && !windowManager.isVisibleState()) {
      windowManager.sendToMain('clear-translation');
      windowManager.sendToMain('prepare-edit-mode');
      windowManager.showCenter(true);
    }
  });

  // 2. Register IPCs
  registerWindowIpc();
  registerTranslationIpc();

  // 2.5 Warm-up Translation Engine
  // REMOVED: Prevent wasteful API quota usage on startup.
  // 2.7 Schedule background worker
  scheduleHealthMonitor();

  // 3. Khởi tạo UI Window
  windowManager.createWindow(preloadPath, distPath, viteDevServerUrl);

  // Hiển thị app ở giữa màn hình ngay khi khởi động
  setTimeout(() => {
    windowManager.sendToMain('prepare-edit-mode');
  }, 1000);

  // Xử lý xung đột Phím tắt
  const shortcutRegistered = globalShortcut.register('CommandOrControl+Alt+X', () => {
    windowManager.startSnipping(preloadPath, distPath, viteDevServerUrl);
  });

  ipcMain.on('start-snip-from-ui', () => {
    windowManager.hide();
    setTimeout(() => {
      windowManager.startSnipping(preloadPath, distPath, viteDevServerUrl);
    }, 150);
  });
  
  if (!shortcutRegistered) {
    console.warn('[main.ts] Ctrl+Alt+X is already registered by another app (e.g. Zalo).');
    setTimeout(() => {
      windowManager.sendToMain('shortcut-failed', 'Phím tắt Ctrl+Alt+X đang bị ứng dụng khác (ví dụ Zalo) chiếm giữ. Vui lòng tắt phím tắt của Zalo hoặc thay đổi phím tắt trong phần cài đặt.');
    }, 3000);
  }

  // Setup TriggerGate (Event Coalescing)
  triggerGate.setOnValidTrigger((text, shouldShowUi) => {
    console.log("[main.ts] MAIN GOT COPY:", text.substring(0, 20), "shouldShowUi:", shouldShowUi);
    if (shouldShowUi) {
      windowManager.showCenter(false); // DO NOT steal focus from user's app!
    }
    // Always send request to React (so it fetches and caches in the background)
    windowManager.sendToMain('translation-request', text);
  });

  // Fast Path: Ctrl+C Keyboard Hook
  mouseHookManager.on('fast-path-copy', (text) => {
    triggerGate.processTrigger(text, 'shortcut');
  });

  // Explicit Path: Alt+Z Keyboard Hook
  mouseHookManager.on('explicit-translate', (text) => {
    triggerGate.processExplicitBypass(text);
  });

  mouseHookManager.on('toggle-app', () => {
    const win = windowManager.win;
    if (win) {
      if (windowManager.isVisibleState()) {
        windowManager.hide();
      } else {
        windowManager.showCenter(true); // Explicit intent, steal focus is OK here
        // Thay vì tự động đọc clipboard, chúng ta clear ô nhập liệu để người dùng tự gõ!
        windowManager.sendToMain('clear-translation');
        windowManager.sendToMain('prepare-edit-mode');
      }
    }
  });

  mouseHookManager.on('start-snipping', () => {
    windowManager.startSnipping(
      preloadPath,
      distPath,
      viteDevServerUrl
    );
  });

  mouseHookManager.start();
  clipboardObserver.start();
  });
} // Close else block

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  mouseHookManager.stop();
  clipboardObserver.stop();
});
