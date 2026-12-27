// Ponte segura entre o app de PC e a página do ORBE-G
// (a página só enxerga estas funções, nada mais do computador)
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('orbeDesktop', {
  isDesktop: true,
  // { closeToTray, openAtLogin }
  getSettings: () => ipcRenderer.invoke('orbe:get-settings'),
  setSettings: (patch) => ipcRenderer.invoke('orbe:set-settings', patch),
  openExternal: (url) => ipcRenderer.invoke('orbe:open-external', url),
  platform: process.platform, // 'win32' | 'darwin' | 'linux'
  // janela foi para a bandeja (false) ou voltou (true)
  onWindowVisibility: (cb) => {
    const h = (_e, visible) => cb(Boolean(visible));
    ipcRenderer.on('orbe:window-visibility', h);
    return () => ipcRenderer.removeListener('orbe:window-visibility', h);
  },
  isWindowVisible: () => ipcRenderer.invoke('orbe:window-visible'),
  getInfo: () => ipcRenderer.invoke('orbe:info'),
  // versões antigas do ORBE-G instaladas em outra pasta (para remover)
  oldInstalls: () => ipcRenderer.invoke('orbe:old-installs'),
  removeOldInstall: (id) => ipcRenderer.invoke('orbe:remove-old-install', id),
  // ☁️ nuvem (Google Drive): login no navegador do PC, chave guardada criptografada
  cloud: {
    signIn: (cfg) => ipcRenderer.invoke('orbe:cloud-signin', cfg),
    token: () => ipcRenderer.invoke('orbe:cloud-token'),
    signOut: () => ipcRenderer.invoke('orbe:cloud-signout'),
    fetch: (url, opts) => ipcRenderer.invoke('orbe:cloud-fetch', url, opts)
  },
  // backup automático em Documentos/ORBE-G/Backups automáticos
  autoBackup: {
    save: (name, bytes) => ipcRenderer.invoke('orbe:autobackup-save', name, bytes),
    openFolder: () => ipcRenderer.invoke('orbe:autobackup-open')
  },
  // Notas e Kanban soltos no desktop (janela própria do Windows)
  dock: {
    open: (kind, opts) => ipcRenderer.invoke('orbe:dock-open', kind, opts),
    close: (kind) => ipcRenderer.invoke('orbe:dock-close', kind),
    focusMain: () => ipcRenderer.invoke('orbe:dock-focus-main'),
    fullscreen: (on) => ipcRenderer.invoke('orbe:dock-fullscreen', on),
    isFullscreen: () => ipcRenderer.invoke('orbe:dock-is-fullscreen'),
    onClosed: (cb) => {
      const h = (_e, kind) => cb(kind);
      ipcRenderer.on('orbe:dock-closed', h);
      return () => ipcRenderer.removeListener('orbe:dock-closed', h);
    }
  },
  // Janelinhas soltas no desktop (Pomodoro, timers, alarmes)
  popout: {
    open: (id, opts) => ipcRenderer.invoke('orbe:popout-open', id, opts),
    close: (id) => ipcRenderer.invoke('orbe:popout-close', id),
    list: () => ipcRenderer.invoke('orbe:popout-list'),
    send: (id, data) => ipcRenderer.send('orbe:popout-data', id, data),
    onAction: (cb) => {
      const h = (_e, id, action) => cb(id, action);
      ipcRenderer.on('orbe:popout-action', h);
      return () => ipcRenderer.removeListener('orbe:popout-action', h);
    },
    onClosed: (cb) => {
      const h = (_e, id) => cb(id);
      ipcRenderer.on('orbe:popout-closed', h);
      return () => ipcRenderer.removeListener('orbe:popout-closed', h);
    },
    onReady: (cb) => {
      const h = (_e, id) => cb(id);
      ipcRenderer.on('orbe:popout-ready', h);
      return () => ipcRenderer.removeListener('orbe:popout-ready', h);
    },
    // do lado da janelinha
    onData: (cb) => {
      const h = (_e, data) => cb(data);
      ipcRenderer.on('orbe:popout-data', h);
      return () => ipcRenderer.removeListener('orbe:popout-data', h);
    },
    act: (action) => ipcRenderer.send('orbe:popout-action', action),
    ready: () => ipcRenderer.send('orbe:popout-ready')
  },
  // Atualização (Windows: baixa e instala sozinho)
  checkUpdate: () => ipcRenderer.invoke('orbe:update-check'),
  installUpdate: () => ipcRenderer.invoke('orbe:update-install'),
  onUpdateState: (cb) => {
    const h = (_e, state) => cb(state);
    ipcRenderer.on('orbe:update-state', h);
    return () => ipcRenderer.removeListener('orbe:update-state', h);
  }
});
