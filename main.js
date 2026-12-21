const { app, BrowserWindow, ipcMain, dialog, screen, globalShortcut, Tray, Menu, nativeImage } = require('electron');
const fs = require('fs'), path = require('path');
let menu, overlay, file, tray, clickThrough = false, allHidden = false;
let userHK = [];
const wp = { preload: path.join(__dirname, 'preload.js'), webSecurity: false };
const ICON = app.isPackaged ? path.join(process.resourcesPath, 'icon.ico') : path.join(__dirname, 'build', 'icon.ico');

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (!overlay && menu) { menu.show(); menu.focus(); } });

const readData = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { companions: [], counter: 0 }; } };

function trayIcon() { // pink circle drawn in code, no image file needed
  const n = 32, b = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - 15.5, y - 15.5), i = (y * n + x) * 4;
    if (d < 15) { const w = d < 6; b[i] = w ? 255 : 199; b[i + 1] = w ? 255 : 143; b[i + 2] = 255; b[i + 3] = 255; }
  }
  return nativeImage.createFromBitmap(b, { width: n, height: n }).resize({ width: 16, height: 16 });
}
function updateTray() {
  if (!tray) return;
  const awake = !!overlay;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: awake ? 'Back to menu' : 'Open menu', click: () => awake ? sleep() : (menu.show(), menu.focus()) },
    { label: 'Bring companions to life!', enabled: !awake, click: wake },
    { type: 'separator' },
    { label: allHidden ? 'Show all companions (Ctrl+Alt+B)' : 'Hide all companions (Ctrl+Alt+B)', enabled: awake, click: toggleAll },
    { label: 'Click-through mode (Ctrl+Alt+T)', type: 'checkbox', checked: clickThrough, enabled: awake, click: toggleThrough },
    { label: 'Start with system', type: 'checkbox', checked: app.getLoginItemSettings({ args: ['--autostart'] }).openAtLogin, click: i => setLogin(i.checked) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]));
}
function setLogin(v) {
  app.setLoginItemSettings({ openAtLogin: v, args: ['--autostart'] });
  if (menu && !menu.isDestroyed()) menu.webContents.send('refresh');
  updateTray();
}
function toggleAll() { allHidden = !allHidden; overlay && overlay.webContents.send('allhidden', allHidden); updateTray(); }
function toggleThrough() {
  if (!overlay) return;
  clickThrough = !clickThrough;
  overlay.setIgnoreMouseEvents(true, clickThrough ? undefined : { forward: true });
  overlay.webContents.send('through', clickThrough); updateTray();
}

function wake() {
  if (overlay) return;
  menu.hide();
  const b = screen.getPrimaryDisplay().bounds;
  overlay = new BrowserWindow({ icon: ICON, ...b, transparent: true, frame: false, hasShadow: false, alwaysOnTop: true,
    skipTaskbar: true, resizable: false, focusable: true, webPreferences: wp });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.loadFile('overlay.html');
  const keys = { E: 'edit', H: 'hide', L: 'lock', M: 'menu', Q: 'quit' };
  for (const k in keys) globalShortcut.register('CommandOrControl+Alt+' + k, () => {
    if (keys[k] === 'menu') return sleep();
    if (keys[k] === 'quit') return app.quit();
    overlay && overlay.webContents.send('hotkey', keys[k]);
  });
  globalShortcut.register('CommandOrControl+Alt+T', toggleThrough);
  globalShortcut.register('CommandOrControl+Alt+B', toggleAll);
  updateTray();
}
function sleep() {
  globalShortcut.unregisterAll();
  if (overlay) { overlay.destroy(); overlay = null; }
  clickThrough = false; allHidden = false;
  menu.show(); menu.webContents.send('refresh'); updateTray();
}

function applyHotkeys(list) {
  for (const a of userHK) { try { globalShortcut.unregister(a); } catch {} }
  userHK = [];
  for (const it of list) {
    if (!it || typeof it !== 'object') continue;
    const action = it.action || it.act || it.id;
    const accel = it.accel || it.key || it.accelerator || it.combo;
    const en = it.enabled !== undefined ? it.enabled : it.on;
    if (en !== undefined && !en) continue;
    if (!action || !accel) continue;
    try {
      if (globalShortcut.isRegistered(accel)) continue;
      const ok = globalShortcut.register(accel, () => { if (overlay && !overlay.isDestroyed()) overlay.webContents.send('hotkey', action); });
      if (ok) userHK.push(accel);
    } catch {}
  }
}

app.whenReady().then(() => {
  file = path.join(app.getPath('userData'), 'data.json');
  menu = new BrowserWindow({ icon: ICON, width: 860, height: 860, minWidth: 560, minHeight: 560, title: 'Companions',
    autoHideMenuBar: true, backgroundColor: '#ffd9ec', webPreferences: wp });
  menu.loadFile('menu.html');
  menu.on('closed', () => app.quit());
  tray = new Tray(ICON); tray.setToolTip('Companions');
  tray.on('click', () => { if (!overlay) { menu.show(); menu.focus(); } else tray.popUpContextMenu(); });
  updateTray();
  const login = app.getLoginItemSettings({ args: ['--autostart'] }), autostart = process.argv.includes('--autostart') || login.wasOpenedAtLogin;
  if (autostart && (readData().settings || {}).autoAwake) menu.webContents.once('did-finish-load', wake);
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => globalShortcut.unregisterAll());

ipcMain.handle('load', () => readData());
ipcMain.on('save', (e, d) => fs.writeFile(file, JSON.stringify(d), () => {}));
ipcMain.handle('pick', async () => {
  const r = await dialog.showOpenDialog(menu, { properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Media', extensions: ['png','gif','jpg','jpeg','webp','apng','avif','bmp','svg','mp4','webm','mkv','mov','m4v','ogv'] }] });
  return r.canceled ? [] : r.filePaths;
});
ipcMain.on('fs', () => menu.setFullScreen(!menu.isFullScreen()));
ipcMain.on('wake', wake);
ipcMain.on('sleep', sleep);
ipcMain.on('ignore', (e, v) => { if (overlay && !clickThrough) overlay.setIgnoreMouseEvents(v, { forward: true }); });
ipcMain.on('through', toggleThrough);
ipcMain.on('quit', () => app.quit());
ipcMain.handle('login:get', () => app.getLoginItemSettings({ args: ['--autostart'] }).openAtLogin);
ipcMain.on('login:set', (e, v) => setLogin(v));
ipcMain.on('hotkeys:set', (e, list) => applyHotkeys(Array.isArray(list) ? list : []));
