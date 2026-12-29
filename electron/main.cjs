const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { startLanServer } = require('./lanServer.cjs');
const { discoverLanHost } = require('./lanDiscovery.cjs');

let mainWindow;
let lanServerInstance = null;
let discoverySocketInstance = null;
let discoveredHostUrl = '';
const LAN_PORT = Number(process.env.PORT) || 3456;

async function createWindow() {
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  const distDir = path.join(__dirname, '../dist');
  const dataDir = path.join(app.getPath('userData'), 'data');

  let localUiUrl = 'http://localhost:5173';

  if (!isDev) {
    // Zero-config LAN Auto-Discovery (JSON API sync only — UI ALWAYS loads from local signed bundle!)
    const discoveredHost = await discoverLanHost(900);
    if (discoveredHost && discoveredHost.url) {
      discoveredHostUrl = discoveredHost.url;
      // Serve local signed UI on loopback only (127.0.0.1); do NOT advertise as a competing host
      const result = await startLanServer({
        distDir,
        dataDir,
        port: LAN_PORT,
        bindHost: '127.0.0.1',
        enableDiscoveryResponder: false
      });
      lanServerInstance = result.server;
      localUiUrl = `http://127.0.0.1:${LAN_PORT}`;
    } else {
      discoveredHostUrl = '';
      // No other host found -> become the LAN Host PC & advertise on UDP
      const result = await startLanServer({
        distDir,
        dataDir,
        port: LAN_PORT,
        bindHost: '0.0.0.0',
        enableDiscoveryResponder: true
      });
      lanServerInstance = result.server;
      discoverySocketInstance = result.discoverySocket;
      localUiUrl = `http://127.0.0.1:${LAN_PORT}`;
    }
  }

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 850,
    minWidth: 960,
    minHeight: 650,
    icon: path.join(__dirname, '../build/icon.ico'),
    title: 'Cheque Manager — Digital Cheque Issuing & Printing System',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });

  // Block popups, webview attachment, and navigation away from the local app origin
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
  mainWindow.webContents.on('will-navigate', (event, navUrl) => {
    try {
      const parsed = new URL(navUrl);
      if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
        event.preventDefault();
      }
    } catch {
      event.preventDefault();
    }
  });

  mainWindow.loadURL(localUiUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Expose auto-discovered Host PC API URL to renderer (data sync only, never remote code)
ipcMain.handle('get-discovered-host-url', async () => {
  return discoveredHostUrl || '';
});

// Handle native print command with custom silent / paper geometry
ipcMain.handle('print-cheque', async (event, options = {}) => {
  if (!mainWindow) return { success: false, error: 'No active window' };
  const safeOptions = options && typeof options === 'object' ? options : {};

  return new Promise((resolve) => {
    mainWindow.webContents.print(
      {
        silent: Boolean(safeOptions.silent),
        printBackground: true,
        margins: {
          marginType: 'none'
        },
        pageSize: {
          width: 203200, // 203.2mm in microns
          height: 76200  // 76.2mm in microns
        },
        landscape: true
      },
      (success, failureReason) => {
        resolve({ success, failureReason: success ? '' : String(failureReason || 'Print failed') });
      }
    );
  });
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (discoverySocketInstance) {
    try { discoverySocketInstance.close(); } catch {}
  }
  if (lanServerInstance) {
    try { lanServerInstance.close(); } catch {}
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
