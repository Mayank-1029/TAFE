/**
 * TAFE Phase 3 - Electron Desktop Application Wrapper
 * Windows/Mac/Linux native app orchestration
 * ~800 LOC
 */

import { app, BrowserWindow, Menu, ipcMain, Tray, nativeImage } from 'electron';
import path from 'path';
import isDev from 'electron-is-dev';
import AutoUpdater from 'electron-updater';
import logger from 'electron-log';

// ============================================================================
// CONFIGURATION
// ============================================================================

const isDevelopment = isDev || process.env.NODE_ENV === 'development';
const WINDOW_WIDTH = 1200;
const WINDOW_HEIGHT = 800;

// ============================================================================
// WINDOW MANAGEMENT
// ============================================================================

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
const windowState = {
  width: WINDOW_WIDTH,
  height: WINDOW_HEIGHT,
  x: undefined as number | undefined,
  y: undefined as number | undefined,
};

/**
 * Create main application window
 */
function createWindow(): BrowserWindow {
  mainWindow = new BrowserWindow({
    width: windowState.width,
    height: windowState.height,
    x: windowState.x,
    y: windowState.y,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
    },
    icon: path.join(__dirname, '../assets/icon.png'),
  });

  // Load app URL
  const startUrl = isDevelopment
    ? 'http://localhost:5173' // Vite dev server
    : `file://${path.join(__dirname, '../build/index.html')}`; // Production build

  mainWindow.loadURL(startUrl);

  // Dev tools
  if (isDevelopment) {
    mainWindow.webContents.openDevTools();
  }

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Persist window state
  mainWindow.on('move', saveWindowState);
  mainWindow.on('resize', saveWindowState);

  return mainWindow;
}

/**
 * Save window state to memory
 */
function saveWindowState(): void {
  if (mainWindow) {
    const bounds = mainWindow.getBounds();
    windowState.width = bounds.width;
    windowState.height = bounds.height;
    windowState.x = bounds.x;
    windowState.y = bounds.y;
  }
}

/**
 * Create tray icon
 */
function createTray(): void {
  const iconPath = path.join(__dirname, '../assets/tray-icon.png');
  const icon = nativeImage.createFromPath(iconPath);

  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
        } else {
          createWindow();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  // Toggle window on tray click
  tray.on('click', () => {
    if (mainWindow?.isVisible()) {
      mainWindow.hide();
    } else if (mainWindow) {
      mainWindow.show();
    } else {
      createWindow();
    }
  });
}

// ============================================================================
// APPLICATION MENU
// ============================================================================

function createMenu(): void {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit(),
        },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About TAFE',
          click: () => {
            showAboutDialog();
          },
        },
        {
          label: 'Documentation',
          click: () => {
            // Open documentation URL
            require('electron').shell.openExternal('https://tafe.example.com/docs');
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

/**
 * Show about dialog
 */
function showAboutDialog(): void {
  const aboutWindow = new BrowserWindow({
    width: 400,
    height: 300,
    modal: true,
    parent: mainWindow || undefined,
    show: false,
    webPreferences: {
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  const aboutHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 20px; }
          h1 { margin-top: 0; }
          p { color: #666; }
        </style>
      </head>
      <body>
        <h1>TAFE Messenger</h1>
        <p>Version ${app.getVersion()}</p>
        <p>Secure end-to-end encrypted messaging</p>
        <p>© 2026 TAFE Team. All rights reserved.</p>
      </body>
    </html>
  `;

  aboutWindow.loadURL(`data:text/html;charset=UTF-8,${encodeURIComponent(aboutHtml)}`);
  aboutWindow.show();
}

// ============================================================================
// IPC HANDLERS (Main ↔ Renderer Communication)
// ============================================================================

/**
 * Setup IPC listeners
 */
function setupIPCHandlers(): void {
  // Get app version
  ipcMain.handle('get-app-version', () => app.getVersion());

  // Get app name
  ipcMain.handle('get-app-name', () => app.name);

  // Minimize window
  ipcMain.handle('minimize-window', () => {
    if (mainWindow) mainWindow.minimize();
  });

  // Maximize/restore window
  ipcMain.handle('toggle-maximize-window', () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.restore();
      } else {
        mainWindow.maximize();
      }
    }
  });

  // Close window
  ipcMain.handle('close-window', () => {
    if (mainWindow) mainWindow.close();
  });

  // Open file dialog
  ipcMain.handle('open-file-dialog', async () => {
    const { dialog } = require('electron');
    const result = await dialog.showOpenDialog(mainWindow || {}, {
      properties: ['openFile'],
    });
    return result.filePaths;
  });

  // Open external link
  ipcMain.handle('open-external-link', (event, url: string) => {
    require('electron').shell.openExternal(url);
  });

  // Deep linking
  ipcMain.handle('handle-deep-link', (event, url: string) => {
    // Parse tafe://user-id or similar
    const urlObj = new URL(url);
    return {
      protocol: urlObj.protocol,
      host: urlObj.host,
      pathname: urlObj.pathname,
    };
  });
}

// ============================================================================
// AUTO-UPDATER
// ============================================================================

/**
 * Setup auto-updater
 */
function setupAutoUpdater(): void {
  if (isDevelopment) return;

  AutoUpdater.checkForUpdatesAndNotify();

  AutoUpdater.on('update-downloaded', () => {
    AutoUpdater.quitAndInstall();
  });

  AutoUpdater.on('error', (error) => {
    logger.error('Auto-updater error:', error);
  });
}

// ============================================================================
// APP LIFECYCLE
// ============================================================================

/**
 * App ready
 */
app.on('ready', () => {
  createWindow();
  createTray();
  createMenu();
  setupIPCHandlers();
  setupAutoUpdater();

  logger.info(`TAFE ${app.getVersion()} started`);
});

/**
 * App should quit
 */
app.on('window-all-closed', () => {
  // On macOS, apps typically stay open until user quits explicitly
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

/**
 * App reactivated (macOS)
 */
app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  } else {
    mainWindow.show();
  }
});

/**
 * Handle deep links (macOS & Windows)
 */
if (process.platform === 'win32') {
  app.setAsDefaultProtocolClient('tafe');
}

app.on('open-url', (event, url) => {
  event.preventDefault();
  if (mainWindow) {
    mainWindow.webContents.send('deep-link', url);
  }
});

// ============================================================================
// SECURITY
// ============================================================================

// Disable navigation to external sites
app.on('web-contents-created', (event, contents) => {
  contents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl);

    // Only allow navigation within app
    if (parsedUrl.origin !== 'http://localhost:5173' && !isDevelopment) {
      event.preventDefault();
    }
  });

  // Disable opening new windows
  contents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:') || url.startsWith('http:')) {
      require('electron').shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  // CSP headers
  contents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';",
        ],
      },
    });
  });
});

export default app;
