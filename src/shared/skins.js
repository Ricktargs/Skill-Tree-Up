// =========================================================
// SKINS (pasta public/skins)
// Uma imagem colocada lá substitui o desenho feito pelo código.
// Sem a imagem, continua o desenho original. Veja o LEIA-ME.txt.
//   personagens/mago.png · arqueiro.png · guerreiro.png · elfa.png · mineiro.png · fada.png
//   cenario/<campo|ilha|praia>-mundo.png · -fundo-perto.png · -fundo-longe.png
//   cenario/casa.png
//   icones/<nome>.png ou .svg
// =========================================================
import { useEffect, useState } from 'react';
import FILES, { STAMP } from 'virtual:orbe-skins';

const set = new Set(FILES);
export const SKIN_FILES = FILES;

export const hasSkin = (path) => set.has(path);
export const skinUrl = (path) => `./skins/${path}?v=${STAMP}`;
/** O primeiro dos caminhos que existe na pasta (ex.: .png ou .svg). */
export const findSkin = (...paths) => paths.find((p) => set.has(p)) || null;

const cache = new Map();
/** Carrega a imagem (ou null se não existir / der erro). */
export function loadSkinImage(path) {
  if (!path || !set.has(path)) return Promise.resolve(null);
  if (!cache.has(path)) {
    cache.set(
      path,
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = skinUrl(path);
      })
    );
  }
  return cache.get(path);
}

// tudo o que está na pasta já começa a carregar; o jogo pega pronto (sem esperar)
const loaded = new Map();
if (typeof Image !== 'undefined') FILES.forEach((p) => {
  if (/\.(png|webp|gif|jpe?g|svg)$/i.test(p)) loadSkinImage(p).then((img) => img && loaded.set(p, img));
});
/** A imagem da skin, se já carregou (para desenhar no canvas a cada quadro). */
let bypass = false;
/** O exportador desliga as skins para gerar os desenhos originais. */
export const setSkinBypass = (v) => (bypass = Boolean(v));
/** Em segundo plano não existe <img>: as texturas chegam prontas (sceneWorker.js). */
export const giveSkin = (path, img) => loaded.set(path, img);
export const skinImg = (path) => (!bypass && path && loaded.get(path)) || null;
/** Imagem → tela (canvas) do tamanho dela. */
export function imageToCanvas(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w || img.naturalWidth;
  c.height = h || img.naturalHeight;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0);
  return c;
}

/** Imagem mais baixa que o desenho (feita antes de ele crescer): fica no pé e o topo vem do desenho. */
// a terra de fora cresceu 240 para baixo (DEEPER, pixelWorld.js): o que falta embaixo de uma imagem de antes disso
export const lowered = (old, h) => (h > 540 && old <= h - 240 ? 240 : 0);
export function fitSceneImage(img, base) {
  const c = document.createElement('canvas');
  c.width = base.width;
  c.height = base.height;
  const g = c.getContext('2d');
  const old = img.naturalHeight || img.height;
  const below = lowered(old, base.height);
  const top = Math.max(0, base.height - old - below);
  if (below) g.drawImage(base, 0, base.height - below, base.width, below, 0, base.height - below, base.width, below);
  if (top) g.drawImage(base, 0, 0, base.width, top, 0, 0, base.width, top);
  g.drawImage(img, 0, top);
  return c;
}

const pixelCache = new Map();
/** Imagem de personagem → { "c,r": "#rrggbb" } (a partir do canto do quadro). */
export async function loadSkinPixels(path, c0, r0) {
  if (pixelCache.has(path)) return pixelCache.get(path);
  const img = await loadSkinImage(path);
  let out = null;
  if (img) {
    const c = imageToCanvas(img);
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    out = {};
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i + 3] < 40) continue;
        out[`${x + c0},${y + r0}`] = `#${((1 << 24) | (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).slice(1)}${d[i + 3] < 250 ? d[i + 3].toString(16) : ''}`; // meio transparente (as asas da Fada) continua assim
      }
    }
  }
  pixelCache.set(path, out);
  return out;
}

/** Hook: pixels de uma skin de personagem (null enquanto carrega ou se não tiver). */
export function useSkinPixels(path, c0, r0) {
  const [px, setPx] = useState(() => (path && pixelCache.has(path) ? pixelCache.get(path) : null));
  useEffect(() => {
    let alive = true;
    if (!path || !set.has(path)) {
      setPx(null);
      return undefined;
    }
    loadSkinPixels(path, c0, r0).then((v) => alive && setPx(v));
    return () => {
      alive = false;
    };
  }, [path, c0, r0]);
  return px;
}

// nomes dos arquivos
export const CLASS_SKIN = {
  wizard: 'mago', archer: 'arqueiro', warrior: 'guerreiro', elf: 'elfa', miner: 'mineiro', fairy: 'fada',
  'elf-archer': 'elfa-arqueira', 'elf-warrior': 'elfa-guerreira', 'miner-mage': 'mineiro-mago', 'miner-archer': 'mineiro-arqueiro', 'fairy-archer': 'fada-arqueira', 'fairy-warrior': 'fada-guerreira'
};
// o outro gênero de cada raça
export const OTHER_SKIN = {
  wizard: 'maga', archer: 'arqueira', warrior: 'guerreira', elf: 'elfo', 'elf-archer': 'elfo-arqueiro', 'elf-warrior': 'elfo-guerreiro',
  miner: 'mineira', 'miner-mage': 'mineira-maga', 'miner-archer': 'mineira-arqueira', fairy: 'fada-homem', 'fairy-archer': 'fada-homem-arqueiro', 'fairy-warrior': 'fada-homem-guerreiro'
};
export const heroSkinPath = (cls, other = false) => ((other ? OTHER_SKIN : CLASS_SKIN)[cls] ? `personagens/${(other ? OTHER_SKIN : CLASS_SKIN)[cls]}.png` : null);
export const LAYER_SKIN = { world: 'mundo', mid: 'fundo-perto', far: 'fundo-longe' };
export const sceneSkinPath = (kind, layer) => (layer === 'house' ? 'cenario/casa.png' : `cenario/${kind}-${LAYER_SKIN[layer]}.png`);
export const ICON_SKIN = {
  profile: 'perfil',
  pomodoro: 'pomodoro',
  missions: 'missoes',
  missionsDone: 'missoes-feitas',
  organize: 'organizar',
  moon: 'lua',
  sun: 'sol',
  settings: 'configuracoes',
  theme: 'tema',
  tasks: 'tarefas',
  notes: 'notas',
  flashcards: 'flashcards'
};
// céu, efeitos e outros desenhos que se mexem
export const SPRITES = {
  sun: 'ceu/sol.png',
  moon: 'ceu/lua.png',
  cloud: 'ceu/nuvem.png',
  cloudNight: 'ceu/nuvem-noite.png',
  ringPlanet: 'ceu/planeta-anel.png',
  craterPlanet: 'ceu/planeta-crateras.png',
  arrow: 'efeitos/flecha.png',
  spell: 'efeitos/feitico.png',
  leafShot: 'efeitos/folha.png',
  starShot: 'efeitos/estrela-da-fada.png',
  flame: 'efeitos/chama.png',
  levelSign: 'cenario/placa-nivel.png',
  bobber: 'itens/boia.png',
  poleStick: 'itens/vara-de-macas-cabo.png',
  pendulum: 'cenario/relogio-pendulo.png',
  windowDay: 'cenario/janela-dia.png',
  windowNight: 'cenario/janela-noite.png',
  tallWindowDay: 'cenario/janela-biblioteca-dia.png',
  tallWindowNight: 'cenario/janela-biblioteca-noite.png',
  wetSoil: 'plantas/terra-molhada.png',
  bridge: 'cenario/ponte-do-lago.png',
  bridgeFront: 'cenario/ponte-do-lago-frente.png',
  bridgeSmall: 'cenario/ponte-do-lago-ilha.png',
  bridgeFrontSmall: 'cenario/ponte-do-lago-ilha-frente.png',
  pot: 'cenario/pote.png',
  planter: 'cenario/jardineira.png',
  treeBloom: 'plantas/flor-da-copa.png',
  worm: 'animais/minhoca.png',
  wormCurl: 'animais/minhoca-encolhida.png'
};
// ferramenta grande que aparece na mão (sem ela, vale a imagem do item)
/** Rocha com minério da mina; `v` 0 a 3 = formato (sem número, -2, -3, -4). */
export const oreSkinPath = (type, v = 0) => `animais/minerio-${type}${v ? `-${v + 1}` : ''}.png`;
export const HAND_SKIN = { pick: 'itens/mao-picareta.png', axe: 'itens/mao-machado.png', scythe: 'itens/mao-foice.png', rod: 'itens/mao-vara-de-pesca.png' };
/** Desenha a imagem centralizada em (x, y), girada e/ou no tamanho `k`. false = não tem imagem. */
export function drawSprite(g, path, x, y, { ang = 0, k = 1 } = {}) {
  const img = skinImg(path);
  if (!img) return false;
  const w = (img.naturalWidth || img.width) * k;
  const h = (img.naturalHeight || img.height) * k;
  if (!ang) g.drawImage(img, Math.round(x + 0.5 - w / 2), Math.round(y + 0.5 - h / 2), Math.round(w), Math.round(h));
  else {
    g.save();
    g.translate(x + 0.5, y + 0.5);
    g.rotate(ang);
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
  }
  return true;
}
// cada estação pode ter a sua imagem: campo-mundo-inverno.png (sem ela, vale campo-mundo.png)
export const SEASON_IDS = ['primavera', 'verao', 'outono', 'inverno'];
export const seasonPath = (path, season) => path.replace(/(\.\w+)$/, `-${season}$1`);
export const seasonSkin = (path, season) => findSkin(seasonPath(path, season), path);
export const seasonImg = (path, season) => skinImg(seasonPath(path, season)) || skinImg(path);
// moradores da vila e vendedor (cada um com sua imagem; não usa a do personagem principal)
export const npcSkinPath = (id) => `personagens/moradores/${id}.png`;
// mais cenários
export const EXTRA_SCENES = { vilaIlha: 'cenario/vila-ilha.png', couraria: 'cenario/couraria.png', courariaBalcao: 'cenario/couraria-balcao.png', mina: 'cenario/mina.png', madeireira: 'cenario/madeireira.png',
  vila: 'cenario/vila.png',
  torre: 'cenario/torre-do-mago.png',
  alquimista: 'cenario/casa-do-alquimista.png',
  alquimistaBalcao: 'cenario/casa-do-alquimista-balcao.png',
  porao: 'cenario/casa-porao.png',
  poraoEscuro: 'cenario/casa-porao-escuro.png',
  loja: 'cenario/loja.png',
  balcao: 'cenario/loja-balcao.png',
  copa: 'cenario/copa.png',
  horta: 'cenario/horta.png',
  hortaPraia: 'cenario/horta-praia.png',
  hortaIlha: 'cenario/horta-ilha.png',
  madeireiraPraia: 'cenario/madeireira-praia.png',
  madeireiraIlha: 'cenario/madeireira-ilha.png'
};
/** Horta e madeireira têm o fundo do cenário: campo (a mata), praia ou ilha. */
export const landScene = (id, scene) => EXTRA_SCENES[id + ({ praia: 'Praia', ilha: 'Ilha' }[scene] || '')];
// horta, mina e madeireira: o nível 1 usa o nome simples, os outros <nome>-nivel-2.png e -nivel-3.png
export const levelScene = (path, level) => (level > 1 ? path.replace(/(\.\w+)$/, `-nivel-${level}$1`) : path);
// plantas: <planta>-<fase>.png (quadradinho de 32 × 32)
export const STAGE_FILE = ['0-semente', '1-broto', '2-crescendo', '3-pronta'];
// a planta gigante (64 × 64 = 4 quadradinhos)
export const bigSkinPath = (crop, stage) => `plantas/gigante-${crop}-${STAGE_FILE[stage]}.png`;
export const cropSkinPath = (crop, stage) => `plantas/${crop}-${STAGE_FILE[stage]}.png`;
// animais e lago
export const ANIMAL_SKINS = {
  fish: (i) => `animais/peixe-${i}.png`,
  frog: (id, pose) => `animais/${id}${{ jump: '-pulando', croak: '-coaxando' }[pose] || ''}.png`,
  lily: 'animais/vitoria-regia.png',
  lilyFlower: 'animais/vitoria-regia-flor.png'
};
// itens (inventário, loja e barra da horta)
export const CLASS_ITEM_FILE = { wizard: 'mago', archer: 'arqueiro', warrior: 'guerreiro', elf: 'elfa', miner: 'mineiro', fairy: 'fada' };
export const MONEY_SKIN = { coin: 'itens/moeda.png', ticket: 'itens/ticket.png', diamond: 'itens/diamante.png', coinBag: 'itens/saco-de-moedas.png' };
export const PICK_FILE = { 'pick:1': 'cobre', 'pick:2': 'ferro', 'pick:3': 'ouro', 'pick:4': 'ouro-ametista', 'pick:5': 'ametista' };
export const CAN_FILE = { 'can:1': 'cobre', 'can:2': 'ferro', 'can:3': 'ametista' };
export function itemSkinPath(id, cls) {
  if (id === 'weapon') return `itens/arma-${CLASS_ITEM_FILE[cls] || 'outra'}.png`;
  if (id === 'can') return 'itens/regador.png';
  if (CAN_FILE[id]) return `itens/regador-${CAN_FILE[id]}.png`;
  if (id === 'star') return 'itens/estrela.png';
  if (id === 'cauldron') return 'itens/caldeirao.png';
  if (id === 'bookPotions') return 'itens/livro-pocoes.png';
  if (id === 'forge') return 'itens/forja.png';
  if (id === 'hammer') return 'itens/marreta.png';
  if (id === 'rod') return 'itens/vara-de-pesca.png';
  if (id === 'ring') return 'itens/anel.png';
  if (id === 'pick') return 'itens/picareta.png';
  if (PICK_FILE[id]) return `itens/picareta-${PICK_FILE[id]}.png`;
  if (id === 'axe') return 'itens/machado.png';
  if (id === 'scythe') return 'itens/foice.png';
  if (MONEY_SKIN[id]) return MONEY_SKIN[id];
  const [kind, crop] = String(id).split(':');
  if (kind === 'big' || kind === 'big-s') return `itens/gigante-${crop}.png`;
  if (kind === 'orb') return `itens/orbe-${crop}.png`;
  if (kind === 'essence') return `itens/essencia-${crop}.png`;
  if (kind === 'prep') return `itens/picado-${crop}.png`;
  if (kind === 'dye') return `itens/corante-${crop}.png`;
  if (kind === 'bomb') return 'itens/saquinho-de-bombas.png';
  if (id === 'craft:capa') return 'itens/capa-de-livro.png';
  if (kind === 'pack') return `itens/mochila-nivel-${crop}.png`;
  if (kind === 'potion') { const n = String(id).split(':')[2]; return `itens/pocao-${crop}${n === '0' ? '-sem-estrela' : n ? `-${n}-estrela${n > 1 ? 's' : ''}` : ''}.png`; }
  if (kind === 'melt') return `itens/balde-${crop}.png`;
  if (kind === 'raw') return `itens/${crop}-bruto.png`;
  if (kind === 'fish') return `itens/peixe-${crop}.png`;
  if (kind === 'bicho') return `itens/${crop}.png`;
  // colheita com estrela: a mesma imagem (a estrela é desenhada por cima)
  return kind === 'seed' ? `itens/semente-${crop}.png` : `itens/${crop}.png`;
}
export const iconSkinPath = (name) => {
  const base = ICON_SKIN[name] || name;
  return findSkin(`icones/${base}.svg`, `icones/${base}.png`, `icones/${base}.webp`);
};
