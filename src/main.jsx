// Antes de tudo: as fotos guardadas fora do localStorage voltam para a memória
// (ver shared/imageStore.js). Só depois o programa começa a ler os dados.
// #popout=…: é uma janelinha solta no desktop (app de PC) — abre só ela.
import { installImageStore } from './shared/imageStore.js'

if (location.hash.startsWith('#popout=')) {
  document.documentElement.className = 'pp-html'
  Promise.all([import('react-dom/client'), import('react'), import('./popout/PopoutApp.jsx')]).then(([{ createRoot }, React, m]) => {
    createRoot(document.getElementById('root')).render(React.createElement(m.default))
  })
} else {
  installImageStore()
    .catch(() => {})
    .finally(() => import('./boot.jsx'))
}
