const { app, BrowserWindow, Menu, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('node:url');
const { applyPendingDatabaseRestore } = require('./main/services/pending-restore.service');

// Expand V8 RAM allowance and enable hardware GPU acceleration to prevent lag across multiple windows
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

// A restored database must be installed before the shared SQLite connection
// and schema migrations are loaded.
applyPendingDatabaseRestore();

// Import aggregated handlers
const { registerAllHandlers } = require('./main/ipc/index');

// Import database and utilities for startup migrations
const { dbGet, closeDatabase, waitForDatabaseReady } = require('./main/services/database');
const { saveDatabaseSnapshot } = require('./main/services/database/backup');
const { runExclusive } = require('./main/services/database/transaction');
const { initializeMissingCashVaults } = require('./main/services/banks.service');
const { getLocalDateString } = require('./main/utils/date');
const { attachShortcutRouter } = require('./main/utils/shortcut-router');

app.on('web-contents-created', (_event, contents) => {
  contents.on('will-attach-webview', event => event.preventDefault());
  contents.on('will-navigate', (event, url) => {
    if (url !== contents.getURL() || !isAppPage(url)) event.preventDefault();
  });
  contents.setWindowOpenHandler(({ url }) => {
    if (url === 'https://wa.me/967738950505') void shell.openExternal(url).catch(console.error);
    return { action: 'deny' };
  });
});

const ipcPages = new Set(['index.html', 'independent-daily.html']
  .map(name => pathToFileURL(path.join(__dirname, name)).href));

function isAppFrame(event) {
  const frame = event.senderFrame;
  if (!frame || frame !== event.sender.mainFrame) return false;
  return isAppPage(frame.url);
}

function isAppPage(value) {
  try {
    const url = new URL(value);
    url.search = '';
    url.hash = '';
    return ipcPages.has(url.href);
  } catch {
    return false;
  }
}

let mainWindow;
let shutdownStarted = false;
let shutdownFinished = false;

function createWindow() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'renderer', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    },
    title: 'مطعم حضرموت اليمن - النظام الإداري'
  });

  if (fs.existsSync(iconPath)) {
    mainWindow.setIcon(iconPath);
  }

  mainWindow.setMenuBarVisibility(false);
  mainWindow.setAutoHideMenuBar(true);
  mainWindow.webContents.on('console-message', ({ message, lineNumber, sourceId }) => {
    console.log('[RENDERER]', message, 'at', sourceId, 'line', lineNumber);
  });
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(async () => {
  try {
    await waitForDatabaseReady();
    await initializeMissingCashVaults();
  } catch (error) {
    console.error('Database initialization failed:', error);
  }
  Menu.setApplicationMenu(null);
  attachShortcutRouter(app, () => mainWindow);
  createWindow();

  // Register all IPC handlers
  registerAllHandlers(mainWindow, isAppFrame);
  void mainWindow.loadFile(path.join(__dirname, 'index.html')).catch(error => console.error('Main window failed to load:', error));

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && !shutdownStarted) {
      createWindow();
      void mainWindow.loadFile(path.join(__dirname, 'index.html')).catch(error => console.error('Main window failed to load:', error));
    }
  });
});

function cleanOldBackups(dirPath, maxDays = 30) {
  if (!fs.existsSync(dirPath)) return;
  const files = fs.readdirSync(dirPath);
  const now = Date.now();
  const maxAgeMs = maxDays * 24 * 60 * 60 * 1000;
  
  files.forEach(file => {
    if (file.startsWith('backup_') && file.endsWith('.sqlite')) {
      const filePath = path.join(dirPath, file);
      try {
        const stats = fs.statSync(filePath);
        if (now - stats.mtimeMs > maxAgeMs) {
          fs.unlinkSync(filePath);
          console.log(`Deleted old backup: ${filePath}`);
        }
      } catch (e) {
        console.error(`Failed to process/delete old backup: ${filePath}`, e);
      }
    }
  });
}

async function saveShutdownBackup() {
  try {
    const today = getLocalDateString();
    const backupDir = path.join(app.getPath('userData'), 'backups');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    const backupPath = path.join(backupDir, `backup_${today}.sqlite`);
    await saveDatabaseSnapshot(backupPath);
    console.log(`Auto-backup saved to: ${backupPath}`);
    
    // Clean old backups in default directory
    cleanOldBackups(backupDir, 30);

    // Try custom backup path from DB settings
    try {
      const row = await dbGet("SELECT value FROM settings WHERE key = 'app_settings'");
      if (row && row.value) {
        const appSettings = JSON.parse(row.value);
        const customPath = appSettings.backupPath;
        if (customPath && fs.existsSync(customPath)) {
          const customBackupPath = path.join(customPath, `backup_${today}.sqlite`);
          if (path.resolve(customBackupPath).toLowerCase() === path.resolve(backupPath).toLowerCase()) return;
          await fs.promises.copyFile(backupPath, customBackupPath);
          console.log(`Custom auto-backup saved to: ${customBackupPath}`);
          
          // Clean old backups in custom directory
          cleanOldBackups(customPath, 30);
        }
      }
    } catch (e) {
      console.error('Failed to save custom auto-backup:', e);
    }
  } catch (err) {
    console.error('Failed to create auto-backup:', err);
  }

}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', event => {
  if (shutdownFinished) return;
  event.preventDefault();
  if (shutdownStarted) return;
  shutdownStarted = true;
  void runExclusive(async () => {
    await saveShutdownBackup();
    await closeDatabase();
  }).catch(error => console.error('Database shutdown failed:', error)).finally(() => {
    shutdownFinished = true;
    app.quit();
  });
});
