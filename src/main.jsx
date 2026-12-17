// Antes de tudo: as fotos guardadas fora do localStorage voltam para a memória
// (ver shared/imageStore.js). Só depois o programa começa a ler os dados.
// #popout=…: é uma janelinha solta no desktop (app de PC) — abre só ela.
// #dock=notes|kanban: Notas ou Kanban soltos numa janela própria (app de PC).
import { installImageStore } from './shared/imageStore.js'
import { installLsdb } from './shared/lsdb.js'

// O programa agora é dividido em arquivos que carregam quando precisa. Se o site
// foi atualizado com a página aberta, os arquivos antigos somem: recarrega uma vez
// (com a versão nova) em vez de dar erro ao abrir um modo.
window.addEventListener('vite:preloadError', (e) => {
  try {
    const last = Number(sessionStorage.getItem('orbe-chunk-reload') || 0)
    if (Date.now() - last < 30000) return // já recarregou agora há pouco: não entra em laço
    sessionStorage.setItem('orbe-chunk-reload', String(Date.now()))
    e.preventDefault()
    window.location.reload()
  } catch {
    /* segue o erro normal */
  }
})

// ⌨️ som de teclado ao digitar em qualquer campo (todas as janelas do programa)
import('./shared/typingSound.js')
  .then((m) => m.installTypingSound())
  .catch(() => {})

if (location.hash.startsWith('#dock=')) {
  // 🪟 Notas ou Kanban soltos no desktop: o mesmo editor/Kanban, numa janela própria
  installLsdb()
    .catch(() => {})
    .then(() => installImageStore())
    .catch(() => {})
    .then(() => Promise.all([import('react-dom/client'), import('react'), import('./dock/DockApp.jsx')]))
    .then(([{ createRoot }, React, m]) => {
      createRoot(document.getElementById('root')).render(React.createElement(m.default))
    })
} else if (location.hash.startsWith('#popout=')) {
  document.documentElement.className = 'pp-html'
  // a janelinha usa a mesma guarda (IndexedDB) e fica sincronizada com a janela principal
  installLsdb()
    .catch(() => {})
    .then(() => Promise.all([import('react-dom/client'), import('react'), import('./popout/PopoutApp.jsx')]))
    .then(([{ createRoot }, React, m]) => {
    createRoot(document.getElementById('root')).render(React.createElement(m.default))
  })
} else {
  // 🗄️ primeiro: os dados passam a ficar no IndexedDB (sem o limite de ~5 MB)
  // ☁️ nuvem: antes de abrir, traz o que mudou nos outros aparelhos (máx. ~8 s)
  installLsdb()
    .catch(() => {})
    .then(() => installImageStore())
    .catch(() => {})
    .then(() => import('./shared/cloud/cloudSync.js').then((m) => m.cloudBoot()).catch(() => {}))
    .finally(() => import('./boot.jsx'))
}
