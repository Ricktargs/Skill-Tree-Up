import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { join, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Versão do programa (package.json) e um carimbo de cada build.
// O site compara o carimbo com o version.json do servidor para saber se tem atualização.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
const BUILD_ID = String(Date.now())

const versionFile = () => ({
  name: 'orbe-version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify({ version: pkg.version, buildId: BUILD_ID }),
    })
  },
})

// =========================================================
// SKINS: public/skins
// O app recebe a lista das imagens que existem na pasta (menos
// "_originais"), para só carregar o que foi colocado lá.
// Trocou um arquivo com o "npm run dev" aberto: o app recarrega.
// =========================================================
const ROOT = dirname(fileURLToPath(import.meta.url))
const SKINS_DIR = join(ROOT, 'public', 'skins')
const SKIN_EXT = /\.(png|svg|webp|gif|jpe?g)$/i

function listSkins(dir = SKINS_DIR) {
  if (!existsSync(dir)) return []
  const out = []
  for (const name of readdirSync(dir)) {
    // "previas": miniaturas da janela Cenário (geradas, não são skins)
    if (name.startsWith('_') || name.startsWith('.') || name === 'previas') continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...listSkins(full))
    else if (SKIN_EXT.test(name)) out.push(relative(SKINS_DIR, full).split(sep).join('/'))
  }
  return out
}

const skinsPlugin = () => {
  const ID = 'virtual:orbe-skins'
  const RID = '\0' + ID
  return {
    name: 'orbe-skins',
    resolveId(id) {
      return id === ID ? RID : null
    },
    load(id) {
      if (id !== RID) return null
      const files = listSkins()
      const stamp = Date.now()
      // nomes.json: nomes dos moradores, plantas, peixes, itens e orbes
      let names = {}
      const nf = join(SKINS_DIR, 'nomes.json')
      if (existsSync(nf)) {
        try {
          names = JSON.parse(readFileSync(nf, 'utf8').replace(/^\uFEFF/, ''))
        } catch (e) {
          console.warn('[skins] nomes.json com erro:', e.message)
        }
      }
      return `export default ${JSON.stringify(files)};\nexport const STAMP = ${stamp};\nexport const NAMES = ${JSON.stringify(names)};`
    },
    // os originais ficam só no projeto (não vão para o programa instalado)
    closeBundle() {
      const extra = join(ROOT, 'dist', 'skins', '_originais')
      if (existsSync(extra)) rmSync(extra, { recursive: true, force: true })
    },
    configureServer(server) {
      const reload = (file) => {
        if (!file.startsWith(SKINS_DIR) || file.includes('_originais') || file.startsWith(join(SKINS_DIR, 'previas')) || !(SKIN_EXT.test(file) || file.endsWith('nomes.json'))) return
        const mod = server.moduleGraph.getModuleById(RID)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.add(SKINS_DIR)
      server.watcher.on('add', reload)
      server.watcher.on('unlink', reload)
      server.watcher.on('change', reload)
      // só no "npm run dev": grava os originais exportados pelo próprio app
      server.middlewares.use('/__orbe-skins/write', (req, res) => {
        if (req.method !== 'POST') return res.end()
        let body = ''
        req.on('data', (c) => (body += c))
        req.on('end', () => {
          try {
            const { path, data, text } = JSON.parse(body)
            const target = join(SKINS_DIR, path)
            if (!target.startsWith(SKINS_DIR) || path.includes('..')) throw new Error('caminho inválido')
            mkdirSync(dirname(target), { recursive: true })
            if (text !== undefined) writeFileSync(target, text, 'utf8')
            else writeFileSync(target, Buffer.from(String(data).split(',').pop(), 'base64'))
            res.end('ok')
          } catch (e) {
            res.statusCode = 400
            res.end(String(e.message || e))
          }
        })
      })
    },
  }
}

// jsPDF: só usamos o desenho direto do PDF; as partes opcionais ficam de fora
const EMPTY = fileURLToPath(new URL('./src/shared/stubs/empty.js', import.meta.url))

export default defineConfig({
  base: './',
  resolve: {
    alias: { html2canvas: EMPTY, canvg: EMPTY, dompurify: EMPTY },
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  // Antes era um arquivo único (viteSingleFile): o programa inteiro (5,5 MB)
  // carregava na abertura. Agora cada modo/janela grande é um arquivo à parte
  // e só carrega quando é aberto.
  plugins: [react(), versionFile(), skinsPlugin()],
  // o que roda em segundo plano (desenhos do Santuário) também precisa da lista de skins
  worker: { format: 'es', plugins: () => [skinsPlugin()] },
})
