// Antes de tudo: as fotos guardadas fora do localStorage voltam para a memória
// (ver shared/imageStore.js). Só depois o programa começa a ler os dados.
import { installImageStore } from './shared/imageStore.js'

installImageStore()
  .catch(() => {})
  .finally(() => import('./boot.jsx'))
