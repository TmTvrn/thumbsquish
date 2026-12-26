/** Thumbsquish as a program: one window, the one built page in it, and what a shop wants (achievements, a way out). No network is used. */
const { app, BrowserWindow, ipcMain, screen, session } = require('electron');
const { join } = require('node:path');
const { readFileSync, writeFileSync } = require('node:fs');

// sound from the first moment: nobody has to click a game first
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// laptops with two graphics cards take the quick one
app.commandLine.appendSwitch('force_high_performance_gpu');

if (!app.requestSingleInstanceLock()) app.quit();

/** The shop, if we were started from it. Without it everything works, only nobody is told. */
let shop = null;
try {
  shop = require('steamworks.js').init();
  require('steamworks.js').electronEnableSteamOverlay();
} catch {
  /* not from the shop */
}

const file = () => join(app.getPath('userData'), 'window.json');
const remembered = () => {
  try {
    return JSON.parse(readFileSync(file(), 'utf8'));
  } catch {
    return { full: true };
  }
};
let win = null;
function open() {
  const was = remembered(),
    area = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(1280, area.width),
    height: Math.min(720, area.height),
    minWidth: 640,
    minHeight: 360,
    fullscreen: was.full !== false,
    backgroundColor: '#1a1210',
    show: false,
    title: 'Thumbsquish',
    autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());
  const keep = () => {
    try {
      writeFileSync(file(), JSON.stringify({ full: win.isFullScreen() }));
    } catch {
      /* then not */
    }
  };
  win.on('enter-full-screen', keep);
  win.on('leave-full-screen', keep);
  // it is one page and stays that page
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => url !== win.webContents.getURL() && e.preventDefault());
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11' || (i.key === 'Enter' && i.alt)) {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    }
  });
  win.webContents.on('render-process-gone', () => win.reload());
  void win.loadFile(join(__dirname, 'thumbsquish.html'), process.env.THUMBSQUISH_QUERY ? { search: process.env.THUMBSQUISH_QUERY } : {});
}
app.whenReady().then(() => {
  // it asks for nothing: no camera, no place, no messages
  session.defaultSession.setPermissionRequestHandler((_w, what, answer) => answer(what === 'fullscreen'));
  open();
});
app.on('second-instance', () => win?.focus());
app.on('window-all-closed', () => app.quit());

const ours = (e) => win && e.sender === win.webContents;
ipcMain.on('quit', (e) => ours(e) && app.quit());
ipcMain.on('full', (e, on) => ours(e) && win.setFullScreen(!!on));
ipcMain.on('is-full', (e) => (e.returnValue = !!win?.isFullScreen()));
ipcMain.on('achieved', (e, id) => {
  if (!ours(e) || !/^[a-z_]{1,40}$/.test(String(id))) return;
  try {
    if (shop && !shop.achievement.isActivated(id)) shop.achievement.activate(id);
  } catch {
    /* the shop does not know it */
  }
});
