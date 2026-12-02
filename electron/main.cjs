// =========================================================
// ORBE-G — app de PC (Electron)
// Abre o mesmo programa do site (dist/index.html) numa janela própria,
// com ícone, atalho na área de trabalho e som da abertura sempre ligado.
// - Fechar a janela deixa o ORBE-G na bandeja (perto do relógio)
// - Pode iniciar junto com o PC (já na bandeja)
// As duas opções ficam nas Configurações (⚙️) do programa.
// =========================================================
const { app, BrowserWindow, Menu, Tray, ipcMain, shell, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

// O som da abertura toca sem precisar de clique (no navegador isso é bloqueado)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setAppUserModelId('com.orbeg.app');

// Um ORBE-G aberto por vez: abrir de novo só traz a janela para frente
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

const ICON = path.join(__dirname, '..', 'dist', 'favicon.ico');
const STARTED_HIDDEN = process.argv.includes('--hidden');
let win = null;
let tray = null;
let quitting = false;
let trayTipShown = false;

// ---------- Opções do app de PC (guardadas num arquivo) ----------
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'desktop-settings.json');
const DEFAULTS = { closeToTray: true, openAtLogin: false };
let settings = { ...DEFAULTS };
function loadSettings() {
  try {
    settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')) };
  } catch {
    settings = { ...DEFAULTS };
  }
  // o Windows é quem sabe se está mesmo iniciando junto
  if (app.isPackaged) settings.openAtLogin = app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin;
}
function saveSettings() {
  try {
    fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 2));
  } catch {
    /* só não lembra */
  }
}
function applyLogin() {
  // No modo de desenvolvimento registraria o electron.exe, então só no app instalado
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: Boolean(settings.openAtLogin), args: ['--hidden'] });
}

// ---------- Janela ----------
function showWindow() {
  if (!win) return createWindow(true);
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function createWindow(show = true) {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 420,
    minHeight: 500,
    show: false,
    title: 'ORBE-G',
    icon: ICON,
    backgroundColor: '#0b0f1a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      // Pomodoro/alarmes continuam contando certinho com a janela na bandeja
      backgroundThrottling: false
    }
  });
  Menu.setApplicationMenu(null);

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.once('ready-to-show', () => {
    if (!show) return;
    win.maximize();
    win.show();
  });

  // A página fica sabendo quando a janela vai para a bandeja (para o som de fundo)
  win.on('hide', () => win.webContents.send('orbe:window-visibility', false));
  win.on('show', () => win.webContents.send('orbe:window-visibility', true));

  // Fechar = ficar na bandeja (se a opção estiver ligada)
  win.on('close', (e) => {
    if (quitting || !settings.closeToTray) return;
    e.preventDefault();
    win.hide();
    if (!trayTipShown && tray) {
      trayTipShown = true;
      try {
        tray.displayBalloon({
          iconType: 'info',
          title: 'O ORBE-G continua aberto',
          content: 'Ele ficou aqui na bandeja. Clique no ícone para voltar ou em "Sair" para fechar de vez.'
        });
      } catch {
        /* sem balão neste Windows */
      }
    }
  });

  // Links para sites abrem no navegador, não dentro do app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (/^https?:/i.test(url)) {
      e.preventDefault();
      shell.openExternal(url);
      return;
    }
    // arquivo solto na janela (foto, texto…): nunca troca o programa pelo arquivo
    if (/^file:/i.test(url) && url.split('#')[0] !== win.webContents.getURL().split('#')[0]) e.preventDefault();
  });

  // F11 = tela cheia · Ctrl+Shift+I = ferramentas (para investigar problemas)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    } else if (input.control && input.shift && input.key.toLowerCase() === 'i') {
      win.webContents.toggleDevTools();
      e.preventDefault();
    }
  });

  win.on('closed', () => {
    win = null;
    // sem a janela principal as janelinhas soltas não têm quem as atualize
    closeAllPopouts();
    if (!settings.closeToTray) app.quit();
  });
  return win;
}

// ---------- Janelinhas soltas no desktop (Pomodoro, timers e alarmes) ----------
// A página principal manda o estado de cada uma (ipc 'orbe:popout-data') e
// recebe de volta os botões apertados nelas ('orbe:popout-action').
const popouts = new Map(); // id -> BrowserWindow
const POP_FILE = () => path.join(app.getPath('userData'), 'popouts.json');
let popBounds = null;
const readPopBounds = () => {
  if (popBounds) return popBounds;
  try {
    popBounds = JSON.parse(fs.readFileSync(POP_FILE(), 'utf8')) || {};
  } catch {
    popBounds = {};
  }
  return popBounds;
};
let popSaveTimer = null;
const savePopBounds = () => {
  clearTimeout(popSaveTimer);
  popSaveTimer = setTimeout(() => {
    try {
      fs.writeFileSync(POP_FILE(), JSON.stringify(popBounds || {}));
    } catch {
      /* só não lembra */
    }
  }, 400);
};
const validPopId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id);
const popIdOf = (sender) => {
  for (const [id, w] of popouts) if (!w.isDestroyed() && w.webContents === sender) return id;
  return null;
};
const tellMain = (channel, ...args) => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args);
};
let closingAllPopouts = false;
function closeAllPopouts() {
  closingAllPopouts = true;
  for (const w of popouts.values()) if (!w.isDestroyed()) w.close();
  popouts.clear();
  closingAllPopouts = false;
}
function popoutMenu(id) {
  const w = popouts.get(id);
  return Menu.buildFromTemplate([
    { label: 'Voltar para dentro do programa', click: () => tellMain('orbe:popout-action', id, 'back') },
    { label: 'Abrir o ORBE-G', click: () => (showWindow(), tellMain('orbe:popout-action', id, 'open')) },
    { type: 'separator' },
    {
      label: 'Sempre por cima',
      type: 'checkbox',
      checked: Boolean(w && !w.isDestroyed() && w.isAlwaysOnTop()),
      click: (item) => {
        if (w && !w.isDestroyed()) w.setAlwaysOnTop(item.checked, 'floating');
      }
    }
  ]);
}
function openPopout(id, opts = {}) {
  if (!validPopId(id)) return false;
  const old = popouts.get(id);
  if (old && !old.isDestroyed()) {
    if (!opts.quiet) old.show();
    return true;
  }
  const saved = readPopBounds()[id];
  // fixou agora pelo menu: abre do tamanho da janelinha de dentro do programa
  const fresh = !opts.quiet && opts.width;
  const width = Math.round(Math.min(900, Math.max(120, (fresh ? opts.width : saved && saved.width) || opts.width || 172)));
  const height = Math.round(Math.min(700, Math.max(60, (fresh ? opts.height : saved && saved.height) || opts.height || 74)));
  const w = new BrowserWindow({
    width,
    height,
    ...(saved && Number.isFinite(saved.x) ? { x: saved.x, y: saved.y } : {}),
    minWidth: 120,
    minHeight: 60,
    frame: false,
    resizable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    title: 'ORBE-G',
    icon: ICON,
    backgroundColor: '#121927',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false
    }
  });
  w.setAlwaysOnTop(true, 'floating');
  popouts.set(id, w);
  w.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: `popout=${id}` });
  w.once('ready-to-show', () => (opts.quiet ? w.showInactive() : w.show()));
  const remember = () => {
    if (w.isDestroyed()) return;
    readPopBounds()[id] = w.getBounds();
    savePopBounds();
  };
  w.on('moved', remember);
  w.on('resized', remember);
  // botão direito na área de arrastar: o menu é nosso (não o do Windows)
  w.on('system-context-menu', (e) => {
    e.preventDefault();
    popoutMenu(id).popup({ window: w });
  });
  w.webContents.on('context-menu', () => popoutMenu(id).popup({ window: w }));
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  w.on('closed', () => {
    if (popouts.get(id) === w) popouts.delete(id);
    // fechou por fora (Alt+F4): volta para dentro do programa
    if (!quitting && !closingAllPopouts) tellMain('orbe:popout-closed', id);
  });
  return true;
}
ipcMain.handle('orbe:popout-open', (_e, id, opts) => openPopout(id, opts && typeof opts === 'object' ? opts : {}));
ipcMain.handle('orbe:popout-close', (_e, id) => {
  const w = popouts.get(id);
  if (w) {
    popouts.delete(id);
    if (!w.isDestroyed()) w.close();
  }
  return true;
});
ipcMain.handle('orbe:popout-list', () => [...popouts.keys()]);
ipcMain.on('orbe:popout-data', (_e, id, data) => {
  const w = popouts.get(id);
  if (w && !w.isDestroyed()) w.webContents.send('orbe:popout-data', data);
});
ipcMain.on('orbe:popout-action', (e, action) => {
  const id = popIdOf(e.sender);
  if (!id || typeof action !== 'string') return;
  if (action === 'open') showWindow();
  tellMain('orbe:popout-action', id, action);
});
ipcMain.on('orbe:popout-ready', (e) => {
  const id = popIdOf(e.sender);
  if (id) tellMain('orbe:popout-ready', id);
});

// ---------- Bandeja ----------
function buildTrayMenu() {
  return Menu.buildFromTemplate([
    { label: 'Abrir ORBE-G', click: showWindow },
    { type: 'separator' },
    {
      label: 'Manter na bandeja ao fechar',
      type: 'checkbox',
      checked: settings.closeToTray,
      click: (item) => updateSettings({ closeToTray: item.checked })
    },
    {
      label: 'Iniciar junto com o PC',
      type: 'checkbox',
      checked: settings.openAtLogin,
      enabled: app.isPackaged,
      click: (item) => updateSettings({ openAtLogin: item.checked })
    },
    { type: 'separator' },
    {
      label: 'Sair do ORBE-G',
      click: () => {
        quitting = true;
        app.quit();
      }
    }
  ]);
}
function createTray() {
  const img = nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('ORBE-G');
  tray.setContextMenu(buildTrayMenu());
  tray.on('click', showWindow);
  tray.on('double-click', showWindow);
}

function updateSettings(patch) {
  settings = { ...settings, ...patch };
  if ('openAtLogin' in patch) applyLogin();
  saveSettings();
  if (tray) tray.setContextMenu(buildTrayMenu());
  return { ...settings, canStartWithPc: app.isPackaged };
}

// ---------- Conversa com a página (Configurações) ----------
ipcMain.handle('orbe:get-settings', () => ({ ...settings, canStartWithPc: app.isPackaged }));
ipcMain.handle('orbe:set-settings', (_e, patch) => {
  const clean = {};
  if (patch && typeof patch.closeToTray === 'boolean') clean.closeToTray = patch.closeToTray;
  if (patch && typeof patch.openAtLogin === 'boolean') clean.openAtLogin = patch.openAtLogin;
  return updateSettings(clean);
});
ipcMain.handle('orbe:open-external', (_e, url) => {
  if (typeof url === 'string' && /^https:\/\//i.test(url)) shell.openExternal(url);
});

// ---------- Atualização automática (Windows) ----------
// Windows: baixa em background e instala SILENCIOSAMENTE (sem wizard, sem perguntas)
// Mac: abre página de download (app não assinado pela Apple)
// Android: usa plugin Capacitor nativo (baixa APK + abre intent "Instalar/Cancelar")
let updater = null;
let updateState = { status: 'idle' };
const sendUpdate = (patch) => {
  updateState = { ...updateState, ...patch };
  if (win && !win.isDestroyed()) win.webContents.send('orbe:update-state', updateState);
};
const canSelfUpdate = () => app.isPackaged && process.platform === 'win32';
function setupUpdater() {
  if (!canSelfUpdate()) return;
  try {
    ({ autoUpdater: updater } = require('electron-updater'));
  } catch {
    updater = null;
    return;
  }
  // AUTO-DOWNLOAD: baixa assim que detecta versão nova (sem precisar clicar)
  updater.autoDownload = true;
  // AUTO-INSTALL SILENCIOSO: ao fechar o app, instala sem wizard (flag /S do NSIS)
  updater.autoInstallOnAppQuit = true;
  updater.on('checking-for-update', () => sendUpdate({ status: 'checking' }));
  updater.on('update-available', (info) => sendUpdate({ status: 'available', version: info.version }));
  updater.on('update-not-available', () => sendUpdate({ status: 'none' }));
  updater.on('download-progress', (p) => sendUpdate({ status: 'downloading', progress: Math.round(p.percent || 0) }));
  updater.on('update-downloaded', (info) => {
    sendUpdate({ status: 'ready', version: info.version });
    if (updateState.installNow) {
      setTimeout(() => {
        quitting = true;
        // true = silent install (usa /S do NSIS), true = force restart
        updater.quitAndInstall(true, true);
      }, 600);
    }
  });
  updater.on('error', (err) => sendUpdate({ status: 'error', error: String((err && err.message) || err).slice(0, 200) }));
  const check = () => updater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000);
  setInterval(check, 6 * 60 * 60 * 1000);
}
// ---------- backup automático: cópias .zip em Documentos/ORBE-G/Backups automáticos ----------
const AUTO_DIR = () => path.join(app.getPath('documents'), 'ORBE-G', 'Backups automáticos');
ipcMain.handle('orbe:autobackup-save', (_e, name, bytes) => {
  try {
    const dir = AUTO_DIR();
    fs.mkdirSync(dir, { recursive: true });
    const safe = String(name || 'ORBE-G-auto.zip').replace(/[^\w.\- ]+/g, '_');
    fs.writeFileSync(path.join(dir, safe), Buffer.from(bytes));
    // guarda só as 10 mais novas
    const files = fs
      .readdirSync(dir)
      .filter((f) => /^ORBE-G-auto-.*\.zip$/.test(f))
      .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    files.slice(10).forEach(({ f }) => fs.unlinkSync(path.join(dir, f)));
    return { ok: true, dir };
  } catch (err) {
    return { ok: false, error: String(err && err.message) };
  }
});
ipcMain.handle('orbe:autobackup-open', () => {
  const dir = AUTO_DIR();
  fs.mkdirSync(dir, { recursive: true });
  return shell.openPath(dir);
});
ipcMain.handle('orbe:info', () => ({ version: app.getVersion(), platform: process.platform, packaged: app.isPackaged, selfUpdate: canSelfUpdate() }));
ipcMain.handle('orbe:update-check', async () => {
  if (!updater) return { status: 'unsupported' };
  try {
    await updater.checkForUpdates();
  } catch {
    /* o estado de erro já foi enviado */
  }
  return updateState;
});
ipcMain.handle('orbe:update-install', async () => {
  if (!updater) return { status: 'unsupported' };
  if (updateState.status === 'ready') {
    quitting = true;
    // true = silent install (usa /S do NSIS)
    updater.quitAndInstall(true, true);
    return updateState;
  }
  sendUpdate({ status: 'downloading', progress: 0, installNow: true });
  updater.downloadUpdate().catch(() => {});
  return updateState;
});

app.on('second-instance', showWindow);
app.on('before-quit', () => {
  quitting = true;
});

app.whenReady().then(() => {
  loadSettings();
  createTray();
  setupUpdater();
  // Iniciou junto com o PC: fica quietinho na bandeja (a janela — e a
  // abertura com som — só aparece quando clicar no ícone)
  if (!STARTED_HIDDEN) createWindow(true);
});
// Com a bandeja ligada o app continua rodando sem janela
app.on('window-all-closed', () => {
  if (!settings.closeToTray) app.quit();
});
