// =====================================================================
//  electron/main.cjs: Retromium as a desktop app
// ---------------------------------------------------------------------
//  The app is the same web page as the website. Electron opens it in a
//  window, served from an app:// address (a plain file:// page can't
//  load JavaScript modules). Everything is offline: fonts, CodeMirror
//  and the games are all inside the app. Your carts and progress are
//  kept in the app's own storage, separate from any browser.
//
//  Run it from a checkout with:  npm install && npm run app
// =====================================================================

const { app, BrowserWindow, protocol, net, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..');   // the folder holding index.html

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 1000,
    minHeight: 640,
    title: 'Retromium',
    backgroundColor: '#15121f',
    icon: path.join(ROOT, 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true },
  });

  // Links to websites (and share links) open in the normal web browser, not in the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); }
  });

  win.loadURL('app://retromium/index.html');

  // Automated check (used when building a release): load, take a picture, quit.
  if (process.env.RETROMIUM_SCREENSHOT) {
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      const image = await win.webContents.capturePage();
      require('node:fs').writeFileSync(process.env.RETROMIUM_SCREENSHOT, image.toPNG());
      app.quit();
    }, 3000));
  }
  return win;
}

// Only one Retromium window: opening the app again focuses it.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(() => {
    // app://retromium/<path> → the file at ROOT/<path> (and nothing outside it)
    protocol.handle('app', (request) => {
      const { pathname } = new URL(request.url);
      const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname)));
      if (!file.startsWith(ROOT + path.sep)) return new Response('Not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });
    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
