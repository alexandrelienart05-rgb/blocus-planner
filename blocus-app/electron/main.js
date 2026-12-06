// Application Windows (Electron) : ouvre www/index.html dans une fenêtre dédiée.
// Le chrono du mode focus s'ouvre dans une petite fenêtre « toujours au-dessus ».
const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

const ICON = path.join(__dirname, '..', 'build', 'icon.png');
let main = null;

function createWindow() {
  main = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 500,
    title: 'Blocus Planner', icon: ICON, autoHideMenuBar: true, backgroundColor: '#0f1117',
    webPreferences: { contextIsolation: true, sandbox: true },
  });

  main.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (frameName === 'blocusFocus') {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 320, height: 205, minWidth: 220, minHeight: 140,
          title: 'Focus', icon: ICON, autoHideMenuBar: true, backgroundColor: '#0f1117',
          alwaysOnTop: true, minimizable: false, maximizable: false, fullscreenable: false,
        },
      };
    }
    if (/^https?:\/\//.test(url)) shell.openExternal(url); // liens externes → navigateur
    return { action: 'deny' };
  });
  main.webContents.on('did-create-window', child => child.setAlwaysOnTop(true, 'floating'));

  main.loadFile(path.join(__dirname, '..', 'www', 'index.html'));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (main) { if (main.isMinimized()) main.restore(); main.focus(); } });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
