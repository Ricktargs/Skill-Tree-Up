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
const os = require('os');
const { spawn, execFileSync } = require('child_process');

// O som da abertura toca sem precisar de clique (no navegador isso é bloqueado)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setAppUserModelId('com.orbeg.app');

// ---------- Versões antigas instaladas em outro lugar ----------
// Já aconteceu: uma instalação antiga (para todos os usuários, em outra pasta) ficava
// registrada para "Iniciar junto com o PC". Ela abria escondida na bandeja, segurava o
// "um ORBE-G por vez" e a versão nova nunca aparecia (ícone e versão velhos).
const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const RUN_NAME = 'com.orbeg.app';
const samePath = (a, b) => path.resolve(String(a || '')).toLowerCase() === path.resolve(String(b || '')).toLowerCase();
function readRunEntry() {
  if (process.platform !== 'win32') return null;
  try {
    const out = execFileSync('reg', ['query', RUN_KEY, '/v', RUN_NAME], { encoding: 'utf8', windowsHide: true });
    const m = out.match(/REG_SZ\s+(.+)/);
    return m ? m[1].trim() : null;
  } catch {
    return null;
  }
}
const runEntryExe = (v) => ((String(v || '').match(/^"([^"]+)"/) || [])[1] || String(v || '').split(' --')[0]).trim();
// "Iniciar junto com o PC" apontando para OUTRO ORBE-G.exe: passa a apontar para este
function fixLoginEntry() {
  if (!app.isPackaged || process.platform !== 'win32') return false;
  const cur = readRunEntry();
  if (!cur || samePath(runEntryExe(cur), process.execPath)) return false;
  try {
    execFileSync('reg', ['add', RUN_KEY, '/v', RUN_NAME, '/t', 'REG_SZ', '/d', `"${process.execPath}" --hidden`, '/f'], { windowsHide: true });
    return true;
  } catch {
    return false;
  }
}
// outro ORBE-G (de outra pasta) aberto: fecha ele para esta versão abrir
function closeOtherOrbeProcesses() {
  if (!app.isPackaged || process.platform !== 'win32') return 0;
  try {
    const me = process.execPath.replace(/'/g, "''");
    const out = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `$p = Get-Process -Name 'ORBE-G' -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path -ne '${me}' }; $n = @($p).Count; if ($n) { $p | Stop-Process -Force }; $n`],
      { encoding: 'utf8', windowsHide: true, timeout: 15000 }
    );
    return parseInt(out, 10) || 0;
  } catch {
    return 0;
  }
}

// Um ORBE-G aberto por vez: abrir de novo só traz a janela para frente
if (!app.requestSingleInstanceLock()) {
  // quem está aberto pode ser uma versão ANTIGA de outra pasta: fecha ela e abre esta
  fixLoginEntry();
  if (closeOtherOrbeProcesses() > 0) {
    app.relaunch();
    app.exit(0);
  } else {
    app.quit();
  }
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
  if (app.isPackaged) {
    if (fixLoginEntry()) settings.openAtLogin = true; // estava ligado, mas num ORBE-G antigo
    else settings.openAtLogin = app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin;
  }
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
let shownOnce = false;
function showWindow() {
  if (!win) return createWindow(true);
  // iniciou escondido com o PC: a primeira vez abre maximizado, como sempre
  if (!shownOnce) {
    shownOnce = true;
    win.maximize();
  }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function createWindow(show = true) {
  shownOnce = show;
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
    closeAllDocks();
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

// ---------- Notas e Kanban soltos no desktop (#dock=notes | #dock=kanban) ----------
// É o mesmo editor de notas / Kanban da página, numa janela própria do Windows
// (com barra, muda de tamanho, aparece na barra de tarefas). Os dados vêm do
// mesmo lugar; a página principal manda as cores do tema pelo BroadcastChannel.
const docks = new Map(); // 'notes' | 'kanban' -> BrowserWindow
const DOCK_TITLES = { notes: 'Notas · ORBE-G', kanban: 'Kanban · ORBE-G', quadro: 'Quadro Digital · ORBE-G', organizador: 'Organizador · ORBE-G', tasks: 'Tarefas · ORBE-G', flash: 'Flashcards · ORBE-G', rotinas: 'Rotinas · ORBE-G' };
const validDock = (kind) => Boolean(DOCK_TITLES[kind]) || /^note-[A-Za-z0-9_-]{1,80}$/.test(String(kind || ''));
function openDock(kind, opts = {}) {
  if (!validDock(kind)) return false;
  const old = docks.get(kind);
  if (old && !old.isDestroyed()) {
    if (old.isMinimized()) old.restore();
    old.show();
    old.focus();
    return true;
  }
  const saved = readPopBounds()[`dock-${kind}`];
  const num = (v) => (Number.isFinite(v) ? Math.round(v) : undefined);
  // soltou arrastando: abre onde soltou; senão, onde estava da última vez
  const at = Number.isFinite(opts.x) ? opts : saved || {};
  const width = Math.max(420, Math.min(2400, num(at.width) || 1000));
  const height = Math.max(360, Math.min(1600, num(at.height) || 720));
  const w = new BrowserWindow({
    width,
    height,
    ...(Number.isFinite(at.x) ? { x: num(at.x), y: num(at.y) } : {}),
    minWidth: 420,
    minHeight: 360,
    show: false,
    title: DOCK_TITLES[kind] || 'Nota · ORBE-G',
    icon: ICON,
    backgroundColor: '#0b0f1a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true
    }
  });
  docks.set(kind, w);
  w.loadFile(path.join(__dirname, '..', 'dist', 'index.html'), { hash: `dock=${kind}` });
  w.once('ready-to-show', () => w.show());
  const remember = () => {
    if (w.isDestroyed() || w.isMinimized() || w.isMaximized()) return;
    readPopBounds()[`dock-${kind}`] = w.getBounds();
    savePopBounds();
  };
  w.on('moved', remember);
  w.on('resized', remember);
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  w.on('closed', () => {
    if (docks.get(kind) === w) docks.delete(kind);
    if (!quitting) tellMain('orbe:dock-closed', kind);
  });
  return true;
}
function closeAllDocks() {
  for (const w of docks.values()) if (!w.isDestroyed()) w.close();
  docks.clear();
}
ipcMain.handle('orbe:dock-open', (_e, kind, opts) => openDock(kind, opts && typeof opts === 'object' ? opts : {}));
ipcMain.handle('orbe:dock-close', (_e, kind) => {
  const w = docks.get(kind);
  if (w && !w.isDestroyed()) w.close();
  return true;
});
// tela cheia da janela solta (botão ⛶ ou F11 dentro dela)
ipcMain.handle('orbe:dock-fullscreen', (e, on) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w || w.isDestroyed()) return false;
  w.setFullScreen(typeof on === 'boolean' ? on : !w.isFullScreen());
  return w.isFullScreen();
});
ipcMain.handle('orbe:dock-is-fullscreen', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  return Boolean(w && !w.isDestroyed() && w.isFullScreen());
});
ipcMain.handle('orbe:dock-focus-main', () => {
  showWindow();
  return true;
});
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
ipcMain.handle('orbe:window-visible', () => Boolean(win && !win.isDestroyed() && win.isVisible()));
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

// ---------- ☁️ Nuvem (Google Drive) ----------
// Login no navegador do computador (com PKCE) e volta por http://127.0.0.1:<porta>.
// A chave de renovação fica guardada criptografada (safeStorage) em cloud.dat.
const CLOUD_FILE = () => path.join(app.getPath('userData'), 'cloud.dat');
const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const readCloud = () => {
  try {
    const raw = fs.readFileSync(CLOUD_FILE());
    const { safeStorage } = require('electron');
    const txt = raw.slice(0, 4).toString() === 'PLN:' ? raw.slice(4).toString('utf8') : safeStorage.decryptString(raw);
    return JSON.parse(txt);
  } catch {
    return null;
  }
};
const writeCloud = (o) => {
  const { safeStorage } = require('electron');
  const txt = JSON.stringify(o);
  const data = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(txt) : Buffer.concat([Buffer.from('PLN:'), Buffer.from(txt, 'utf8')]);
  fs.writeFileSync(CLOUD_FILE(), data);
};
const tokenRequest = async (params) => {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(j.error_description || j.error || `HTTP ${r.status}`);
    e.code = j.error;
    throw e;
  }
  return j;
};
let cloudSigning = null;
ipcMain.handle('orbe:cloud-signin', async (_e, cfg) => {
  if (cloudSigning) return { ok: false, error: 'O login já está aberto no navegador.' };
  const crypto = require('crypto');
  const http = require('http');
  const { clientId, clientSecret, scope } = cfg || {};
  if (!clientId || !scope) return { ok: false, error: 'Configuração do Google ausente.' };
  const verifier = b64url(crypto.randomBytes(48));
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  const state = b64url(crypto.randomBytes(16));
  const server = http.createServer();
  cloudSigning = server;
  try {
    await new Promise((res, rej) => server.listen(0, '127.0.0.1', res).on('error', rej));
    const redirect = `http://127.0.0.1:${server.address().port}`;
    const url = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: clientId, redirect_uri: redirect, response_type: 'code', scope, code_challenge: challenge, code_challenge_method: 'S256', state, access_type: 'offline', prompt: 'consent' })}`;
    const codeP = new Promise((res, rej) => {
      const timer = setTimeout(() => rej(new Error('O login demorou demais. Tente de novo.')), 5 * 60000);
      server.on('request', (req, resp) => {
        const u = new URL(req.url, redirect);
        if (u.pathname !== '/') {
          resp.writeHead(404);
          return resp.end();
        }
        const ok = u.searchParams.get('state') === state && u.searchParams.get('code');
        resp.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        resp.end(`<!doctype html><meta charset="utf-8"><title>ORBE-G</title><body style="font-family:system-ui;background:#111;color:#eee;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><div style="font-size:48px">${ok ? '☁️✅' : '⚠️'}</div><h2>${ok ? 'Pronto! Pode voltar para o ORBE-G.' : 'O login não foi concluído.'}</h2><p style="color:#999">Pode fechar esta aba.</p></div></body>`);
        clearTimeout(timer);
        if (ok) res(u.searchParams.get('code'));
        else rej(new Error(u.searchParams.get('error') === 'access_denied' ? 'Login cancelado.' : 'O login não foi concluído.'));
      });
    });
    shell.openExternal(url);
    const code = await codeP;
    const tok = await tokenRequest({ code, client_id: clientId, client_secret: clientSecret || '', redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: verifier });
    writeCloud({ clientId, clientSecret, refresh: tok.refresh_token, access: tok.access_token, exp: Date.now() + (Number(tok.expires_in) || 3600) * 1000 });
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
    return { ok: true, token: tok.access_token };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  } finally {
    cloudSigning = null;
    server.close();
  }
});
ipcMain.handle('orbe:cloud-token', async () => {
  const c = readCloud();
  if (!c || !c.refresh) return { token: null };
  if (c.access && c.exp - 60000 > Date.now()) return { token: c.access };
  try {
    const tok = await tokenRequest({ client_id: c.clientId, client_secret: c.clientSecret || '', refresh_token: c.refresh, grant_type: 'refresh_token' });
    writeCloud({ ...c, access: tok.access_token, exp: Date.now() + (Number(tok.expires_in) || 3600) * 1000 });
    return { token: tok.access_token };
  } catch (e) {
    if (e.code === 'invalid_grant') {
      try {
        fs.unlinkSync(CLOUD_FILE());
      } catch {
        /* ok */
      }
      return { token: null, revoked: true };
    }
    return { token: null, error: e.message };
  }
});
ipcMain.handle('orbe:cloud-signout', async () => {
  const c = readCloud();
  if (c && c.refresh) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(c.refresh)}`, { method: 'POST' }).catch(() => {});
  try {
    fs.unlinkSync(CLOUD_FILE());
  } catch {
    /* ok */
  }
  return true;
});
// pedidos ao Drive passam por aqui (a página é file:// e o Google recusaria pelo CORS)
ipcMain.handle('orbe:cloud-fetch', async (_e, url, opts) => {
  if (typeof url !== 'string' || !/^https:\/\/www\.googleapis\.com\/(drive|upload\/drive)\/v3\//.test(url)) return { status: 400, body: new Uint8Array() };
  const o = opts || {};
  const r = await fetch(url, { method: o.method || 'GET', headers: o.headers || {}, body: o.body ? Buffer.from(o.body) : undefined });
  return { status: r.status, body: new Uint8Array(await r.arrayBuffer()) };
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
// ---------- telinha "Atualizando…" (fica na tela enquanto o instalador roda, até o app abrir de novo) ----------
// O app fecha para o instalador trocar os arquivos, então a telinha é um processo à parte
// (PowerShell + WinForms, sem nada para instalar). O app novo, ao abrir, avisa por um arquivo
// e ela some. Se algo der errado, some sozinha depois de 3 minutos.
const SPLASH_DONE = () => path.join(os.tmpdir(), 'orbe-update-done.flag');
const SPLASH_PENDING = () => path.join(os.tmpdir(), 'orbe-update-pending.flag');
function showUpdateSplash(version, relaunch = true) {
  if (process.platform !== 'win32') return;
  try {
    const icon = path.join(os.tmpdir(), 'orbe-update-icon.png');
    fs.writeFileSync(icon, fs.readFileSync(path.join(__dirname, 'icon-256.png')));
    try {
      fs.unlinkSync(SPLASH_DONE());
    } catch {
      /* não existia */
    }
    fs.writeFileSync(SPLASH_PENDING(), String(Date.now()));
    const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
    const ps = `
Add-Type -AssemblyName System.Windows.Forms; Add-Type -AssemblyName System.Drawing
$f = New-Object Windows.Forms.Form
$f.FormBorderStyle = 'None'; $f.StartPosition = 'CenterScreen'; $f.TopMost = $true; $f.ShowInTaskbar = $false
$f.Size = New-Object Drawing.Size(340, 92); $f.BackColor = [Drawing.Color]::FromArgb(7,3,15)
$in = New-Object Windows.Forms.Panel; $in.Location = New-Object Drawing.Point(2,2); $in.Size = New-Object Drawing.Size(336,88); $in.BackColor = [Drawing.Color]::FromArgb(34,18,59); $f.Controls.Add($in)
$pic = New-Object Windows.Forms.PictureBox; $pic.Image = [Drawing.Image]::FromFile(${q(path.join(os.tmpdir(), 'orbe-update-icon.png'))}); $pic.SizeMode = 'Zoom'; $pic.Location = New-Object Drawing.Point(16,18); $pic.Size = New-Object Drawing.Size(52,52); $in.Controls.Add($pic)
$t = New-Object Windows.Forms.Label; $t.Text = ${q('Atualizando o ORBE-G')}; $t.ForeColor = [Drawing.Color]::FromArgb(243,233,255); $t.Font = New-Object Drawing.Font('Segoe UI', 11, [Drawing.FontStyle]::Bold); $t.Location = New-Object Drawing.Point(82,16); $t.AutoSize = $true; $in.Controls.Add($t)
$s = New-Object Windows.Forms.Label; $s.Text = ${q(relaunch ? (version ? `versão ${version} · já volta sozinho` : 'já volta sozinho') : version ? `versão ${version} · abre nova da próxima vez` : 'a nova versão abre da próxima vez')}; $s.ForeColor = [Drawing.Color]::FromArgb(165,140,201); $s.Font = New-Object Drawing.Font('Segoe UI', 8.5); $s.Location = New-Object Drawing.Point(83,38); $s.AutoSize = $true; $in.Controls.Add($s)
$track = New-Object Windows.Forms.Panel; $track.Location = New-Object Drawing.Point(84,60); $track.Size = New-Object Drawing.Size(232,8); $track.BackColor = [Drawing.Color]::FromArgb(47,26,77); $in.Controls.Add($track)
$bar = New-Object Windows.Forms.Panel; $bar.Location = New-Object Drawing.Point(0,0); $bar.Size = New-Object Drawing.Size(70,8); $bar.BackColor = [Drawing.Color]::FromArgb(255,79,163); $track.Controls.Add($bar)
$script:x = -70; $script:start = Get-Date; $script:seen = $false; $script:goneAt = $null; $script:k = 0
$tm = New-Object Windows.Forms.Timer; $tm.Interval = 30
$tm.Add_Tick({
  $script:x += 5; if ($script:x -gt 232) { $script:x = -70 }; $bar.Left = $script:x
  # o instalador terminou? (sem reabrir o app, some uns segundos depois dele)
  $script:k += 1
  if ($script:k % 20 -eq 0) {
    $inst = Get-Process -Name 'ORBE-G-Instalador','installer' -ErrorAction SilentlyContinue
    if ($inst) { $script:seen = $true; $script:goneAt = $null } elseif ($script:seen -and -not $script:goneAt) { $script:goneAt = Get-Date }
  }
  $finished = ${relaunch ? '$false' : '$true'} -and $script:goneAt -and (((Get-Date) - $script:goneAt).TotalSeconds -gt 2)
  if ($finished -or (Test-Path ${q(SPLASH_DONE())}) -or (((Get-Date) - $script:start).TotalSeconds -gt 180)) {
    $tm.Stop(); Remove-Item ${q(SPLASH_DONE())} -ErrorAction SilentlyContinue; Remove-Item ${q(SPLASH_PENDING())} -ErrorAction SilentlyContinue; $f.Close()
  }
})
$tm.Start(); [Windows.Forms.Application]::Run($f)
`;
    spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', ps], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {
    /* sem a telinha: a atualização continua igual */
  }
}
// ---------- versões: comparar, instalador baixado, ícones ----------
const isNewer = (a, b) => {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};
const DOWNLOADED_FILE = () => path.join(app.getPath('userData'), 'update-downloaded.json');
const writeDownloaded = (v) => {
  try {
    fs.writeFileSync(DOWNLOADED_FILE(), JSON.stringify({ version: v }));
  } catch {
    /* ok */
  }
};
// apaga o instalador que ficou guardado (pasta "pending" do atualizador)
function clearPendingInstaller() {
  try {
    const base = process.env.LOCALAPPDATA;
    if (base) fs.rmSync(path.join(base, 'skill-tree-rpg-updater', 'pending'), { recursive: true, force: true });
  } catch {
    /* em uso: tenta na próxima */
  }
}
// ao abrir: instalador guardado de versão igual/mais velha não serve mais
function cleanOldInstaller() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  try {
    const { version } = JSON.parse(fs.readFileSync(DOWNLOADED_FILE(), 'utf8'));
    if (!isNewer(version, app.getVersion())) {
      clearPendingInstaller();
      fs.unlinkSync(DOWNLOADED_FILE());
    }
  } catch {
    /* nada guardado */
  }
}
// primeira abertura de uma versão nova: o Windows renova o cache de ícones (atalhos com o ícone certo)
function refreshIconsAfterUpdate() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  const file = path.join(app.getPath('userData'), 'last-version.txt');
  let last = '';
  try {
    last = fs.readFileSync(file, 'utf8').trim();
  } catch {
    /* primeira vez */
  }
  if (last === app.getVersion()) return;
  try {
    fs.writeFileSync(file, app.getVersion());
    // regrava os atalhos que apontam para este ORBE-G (área de trabalho, Menu Iniciar, barra de tarefas)
    // e renova o cache: sem isso o Windows às vezes mostrava uma folha em branco no lugar do ícone
    const exe = process.execPath.replace(/'/g, "''");
    const ps = `$sh = New-Object -ComObject WScript.Shell; $exe = '${exe}';
Get-ChildItem ([Environment]::GetFolderPath('Desktop')), "$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs", "$env:APPDATA\\Microsoft\\Internet Explorer\\Quick Launch\\User Pinned" -Recurse -Filter *.lnk -ErrorAction SilentlyContinue | ForEach-Object { $l = $sh.CreateShortcut($_.FullName); if ($l.TargetPath -eq $exe) { $l.IconLocation = "$exe,0"; $l.Save() } };
$ie = Join-Path $env:SystemRoot 'System32\\ie4uinit.exe'; & $ie -ClearIconCache; & $ie -show`;
    spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', ps], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {
    /* sem renovar: o Windows atualiza sozinho com o tempo */
  }
}

// ---------- outras instalações do ORBE-G (versões antigas em outra pasta) ----------
const UNINSTALL_KEYS = ['HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall', 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall', 'HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'];
function findOtherInstalls() {
  if (!app.isPackaged || process.platform !== 'win32') return [];
  const out = [];
  UNINSTALL_KEYS.forEach((root) => {
    let txt = '';
    try {
      txt = execFileSync('reg', ['query', root, '/s', '/f', 'ORBE-G', '/d'], { encoding: 'utf8', windowsHide: true });
    } catch {
      return;
    }
    // a busca só traz os valores que têm "ORBE-G": lê cada chave achada inteira
    const keys = [...new Set(txt.split(/\r?\n/).filter((l) => l.startsWith('HKEY_')).map((l) => l.trim()))];
    keys.forEach((key) => {
      let block = '';
      try {
        block = execFileSync('reg', ['query', key], { encoding: 'utf8', windowsHide: true }).trim();
      } catch {
        return;
      }
      const val = (name) => (block.match(new RegExp(`\\s${name}\\s+REG_\\w+\\s+(.+)`)) || [])[1];
      const nameV = (val('DisplayName') || '').trim();
      if (!/^ORBE-G\b/i.test(nameV)) return;
      const un = (val('UninstallString') || '').trim();
      const exe = (un.match(/^"([^"]+)"/) || [])[1] || un.split(' /')[0];
      if (!exe) return;
      const dir = path.dirname(exe);
      if (samePath(dir, path.dirname(process.execPath))) return; // esta instalação
      out.push({ id: key, name: nameV, version: (val('DisplayVersion') || '').trim(), dir, uninstaller: exe, allUsers: block.startsWith('HKEY_LOCAL_MACHINE') || /\/allusers/i.test(un) });
    });
  });
  return out;
}
ipcMain.handle('orbe:old-installs', () => findOtherInstalls().map(({ id, name, version, dir, allUsers }) => ({ id, name, version, dir, allUsers })));
ipcMain.handle('orbe:remove-old-install', async (_e, id) => {
  const it = findOtherInstalls().find((x) => x.id === id);
  if (!it) return { ok: false };
  // O desinstalador antigo cancelava em silêncio (ele vê o ORBE-G novo aberto e desiste).
  // Então a limpeza é feita aqui: fecha a versão antiga, apaga a pasta dela (só se for mesmo
  // uma instalação do ORBE-G), o registro no Windows e os atalhos que apontam para ela.
  closeOtherOrbeProcesses();
  const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
  const regPath = it.id.replace(/^HKEY_LOCAL_MACHINE/, 'HKLM:').replace(/^HKEY_CURRENT_USER/, 'HKCU:');
  const script = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    `$dir = ${q(it.dir)}`,
    "if ((Test-Path (Join-Path $dir 'ORBE-G.exe')) -and (Test-Path (Join-Path $dir 'Uninstall ORBE-G.exe'))) { Remove-Item -LiteralPath $dir -Recurse -Force }",
    `Remove-Item -LiteralPath ${q(regPath)} -Recurse -Force`,
    "$sh = New-Object -ComObject WScript.Shell",
    "foreach ($p in @(\"$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\", \"$env:PUBLIC\\Desktop\")) { Get-ChildItem $p -Recurse -Filter *.lnk | ForEach-Object { $t = $sh.CreateShortcut($_.FullName).TargetPath; if ($t -and $t.StartsWith($dir, [StringComparison]::OrdinalIgnoreCase)) { Remove-Item -LiteralPath $_.FullName -Force } } }"
  ].join('\r\n');
  try {
    // o comando vai direto, sem passar por um arquivo temporário: como pode rodar como
    // administrador, outro programa poderia trocar o arquivo antes da hora
    const args = `-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${Buffer.from(script, 'utf16le').toString('base64')}`;
    const ps = `Start-Process powershell.exe -ArgumentList ${q(args)} -WindowStyle Hidden -Wait${it.allUsers ? ' -Verb RunAs' : ''}`;
    await new Promise((resolve) => {
      const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', ps], { windowsHide: true });
      child.on('exit', resolve);
      child.on('error', resolve);
    });
    fixLoginEntry();
    const still = findOtherInstalls().some((x) => x.id === id);
    return { ok: !still, cancelled: still };
  } catch {
    return { ok: false };
  }
});

// o app (novo) abriu: a telinha de "Atualizando…" pode sumir
function closeUpdateSplash() {
  try {
    if (fs.existsSync(SPLASH_PENDING())) fs.writeFileSync(SPLASH_DONE(), '1');
  } catch {
    /* nada */
  }
}
let installStarted = false;
function installUpdateNow() {
  quitting = true;
  installStarted = true;
  showUpdateSplash(updateState.version);
  // true = instalação silenciosa (/S do NSIS: sem perguntas), true = abre o app de novo no fim
  setTimeout(() => updater.quitAndInstall(true, true), 350);
}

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
  updater.allowDowngrade = false; // nunca instala versão mais velha
  // AUTO-INSTALL SILENCIOSO: ao fechar o app, instala sem wizard (flag /S do NSIS)
  updater.autoInstallOnAppQuit = true;
  updater.on('checking-for-update', () => sendUpdate({ status: 'checking' }));
  updater.on('update-available', (info) => sendUpdate({ status: 'available', version: info.version }));
  updater.on('update-not-available', () => sendUpdate({ status: 'none' }));
  updater.on('download-progress', (p) => sendUpdate({ status: 'downloading', progress: Math.round(p.percent || 0) }));
  updater.on('update-downloaded', (info) => {
    // baixou algo que não é mais novo que esta versão: não instala (nunca volta para trás)
    if (!isNewer(info.version, app.getVersion())) {
      clearPendingInstaller();
      sendUpdate({ status: 'none' });
      return;
    }
    writeDownloaded(info.version);
    sendUpdate({ status: 'ready', version: info.version });
    if (updateState.installNow) {
      setTimeout(installUpdateNow, 600);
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
    installUpdateNow();
    return updateState;
  }
  sendUpdate({ status: 'downloading', progress: 0, installNow: true });
  updater.downloadUpdate().catch(() => {});
  return updateState;
});

app.on('second-instance', showWindow);
app.on('before-quit', () => {
  quitting = true;
  // fechando com atualização baixada: ela instala agora (sem reabrir) — mostra a telinha
  if (!installStarted && updater && updater.autoInstallOnAppQuit && updateState.status === 'ready') {
    installStarted = true;
    showUpdateSplash(updateState.version, false);
  }
});

app.whenReady().then(() => {
  closeUpdateSplash();
  cleanOldInstaller();
  refreshIconsAfterUpdate();
  loadSettings();
  createTray();
  setupUpdater();
  // Iniciou junto com o PC: a página abre invisível, para alarmes, nuvem e backup
  // funcionarem. A janela — e a abertura com som — só aparece ao clicar no ícone.
  createWindow(!STARTED_HIDDEN);
});
// Com a bandeja ligada o app continua rodando sem janela
app.on('window-all-closed', () => {
  if (!settings.closeToTray) app.quit();
});
