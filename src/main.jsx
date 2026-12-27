// Antes de tudo: as fotos guardadas fora do localStorage voltam para a memória
// (ver shared/imageStore.js). Só depois o programa começa a ler os dados.
// #popout=…: é uma janelinha solta no desktop (app de PC) — abre só ela.
// #dock=notes|kanban: Notas ou Kanban soltos numa janela própria (app de PC).
import { installImageStore } from './shared/imageStore.js'
import { installLsdb } from './shared/lsdb.js'
import { installCsp } from './shared/csp.js'
installCsp()
// pede ao navegador para não apagar os dados quando faltar espaço
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {})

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

// 🔒 os dados só estão no IndexedDB e ele não abriu: melhor avisar do que abrir vazio (e salvar por cima)
const openData = () =>
  installLsdb().catch((e) => {
    if (!e || e.message !== 'orbe-data-locked') return
    const root = document.getElementById('root')
    root.innerHTML = '<div role="alert" style="max-width:420px;margin:18vh auto;padding:24px;font:16px/1.5 system-ui,sans-serif;text-align:center;color:#eee;background:#1d1830;border-radius:14px"><b style="font-size:20px">Não consegui abrir seus dados</b><p>Eles continuam guardados neste aparelho. Feche outras janelas do ORBE-G e tente de novo.</p><button type="button" style="padding:10px 20px;font:inherit;cursor:pointer">Tentar de novo</button></div>'
    root.querySelector('button').onclick = () => window.location.reload()
    return new Promise(() => {})
  })

if (location.hash.startsWith('#dock=')) {
  // 🪟 Notas ou Kanban soltos no desktop: o mesmo editor/Kanban, numa janela própria
  openData()
    .then(() => installImageStore())
    .catch(() => {})
    .then(() => Promise.all([import('react-dom/client'), import('react'), import('./dock/DockApp.jsx')]))
    .then(([{ createRoot }, React, m]) => {
      createRoot(document.getElementById('root')).render(React.createElement(m.default))
    })
} else if (location.hash.startsWith('#popout=')) {
  document.documentElement.className = 'pp-html'
  // a janelinha usa a mesma guarda (IndexedDB) e fica sincronizada com a janela principal
  openData()
    .then(() => Promise.all([import('react-dom/client'), import('react'), import('./popout/PopoutApp.jsx')]))
    .then(([{ createRoot }, React, m]) => {
    createRoot(document.getElementById('root')).render(React.createElement(m.default))
  })
} else {
  // 🗄️ primeiro: os dados passam a ficar no IndexedDB (sem o limite de ~5 MB)
  // ☁️ nuvem: antes de abrir, traz o que mudou nos outros aparelhos (máx. ~8 s)
  openData()
    .then(() => installImageStore())
    .catch(() => {})
    // 🛟 dado que não abre: guarda o original à parte antes de o programa usar o inicial
    .then(() => import('./shared/rescue.js').then((m) => m.runRescue()))
    .catch(() => {})
    // 🧹 perfis excluídos da última vez: apaga o que sobrou deles
    .then(() => import('./shared/purgeProfiles.js').then((m) => m.purgeDeletedProfiles()))
    .catch(() => {})
    .then(() => import('./shared/cloud/cloudSync.js').then((m) => m.cloudBoot()).catch(() => {}))
    .finally(() => import('./boot.jsx'))
}
