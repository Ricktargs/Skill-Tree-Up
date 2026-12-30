/* =========================================================
   HORTA, INVENTÁRIO E MOEDAS DO SANTUÁRIO
   - Canteiros de 4 × 6: 2 no nível 1, 6 no nível 2 e 12 no nível 3.
   - 9 plantas: cenoura, batata-doce, trigo, batata, tomate, melão, jerimum, melancia e cana-de-açúcar.
   - A planta cresce sempre, mesmo com o app fechado: na terra
     molhada (rega ou chuva) no tempo normal, na seca na metade.
   - Inventário de 20 espaços: a arma do personagem fica no 1º;
     colheitas e sementes empilham nos outros.
   - Húmus de minhoca: 12 horas em um canteiro (cresce 2×, às vezes
     dobra a colheita e a planta sai com estrela, valendo mais).
   - Moedas: vende a colheita e compra sementes na lojinha do Seu Bartolomeu.
========================================================= */
import { BICHOS, BICHO_IDS } from "./bichos.js";
import { loadJSON, saveJSON } from "./storage";
import { rainIntervals } from "./weather.js";
import { BOMB, BOMB_ID, POTIONS, POTION_IDS, POTION_MAX, STAR_MS, activeFx, potionItem, potionSell, starsOf } from "./potions.js";

const KEY = "eu-sou-arvore-canteiro";
export const BED_COLS = 4;
export const BED_ROWS = 6;
// quantos canteiros cada nível abre (os novos entram no fim: os de antes não mudam de lugar)
const BEDS_AT = [2, 6, 12];
export const BED_COUNT = BEDS_AT[BEDS_AT.length - 1];
// níveis da horta: preço de cada um em moedas
export const PLACE_IDS = ["farm"];
export const MAX_PLACE_LEVEL = 3;
export const placeCosts = () => [0, 40000, 150000];
const cleanLevel = (n) => Math.max(1, Math.min(MAX_PLACE_LEVEL, Math.floor(+n) || 1));
export const bedsAt = (level) => BEDS_AT[cleanLevel(level) - 1];
export const placeLevel = (g, place) => cleanLevel(g.levels && g.levels[place]);
export const setPlaceLevel = (g, place, level) => (PLACE_IDS.includes(place) ? { ...g, levels: { ...g.levels, [place]: cleanLevel(level) } } : g);
export const nextPlaceCost = (g, place) => placeCosts(place)[placeLevel(g, place)] ?? null; // null = já está no máximo
export function upgradePlace(g, place) {
  const cost = nextPlaceCost(g, place);
  if (!PLACE_IDS.includes(place) || cost === null) return { g, ok: false, msg: "Já está no nível máximo" };
  if (g.coins < cost) return { g, ok: false, msg: "Moedas insuficientes" };
  const level = placeLevel(g, place) + 1;
  return { g: { ...setPlaceLevel(g, place, level), coins: g.coins - cost }, ok: true, level };
}
export const TILES = BED_COLS * BED_ROWS * BED_COUNT;
export const CAN_MAX = 40;
// bolsa: os 9 primeiros espaços são a barra de itens (1 a 9) e, do 10 em diante, vem a mochila.
// As ferramentas também são itens (tool:...): dá para mover, tirar da barra e guardar no baú.
export const HOT_SIZE = 9;
export const BAG_SIZE = 30; // mochila
const PACK_AT = 10;
// eram as duas mãos: continuam no lugar (a mochila não muda de posição), sempre vazios
const HANDS = [HOT_SIZE, PACK_AT + BAG_SIZE];
export const INV_SIZE = PACK_AT + BAG_SIZE + 1;
/** Os espaços da mochila, na ordem em que aparecem. */
export const packSlots = Array.from({ length: BAG_SIZE }, (_, k) => PACK_AT + k);
export const TOOL_IDS = ["can", "rod", "seed", "scythe"];
const TOOL_INFO = {
  can: { name: "Regador", icon: "🚿" },
  rod: { name: "Vara de pesca", icon: "🎣" },
  seed: { name: "Saco de sementes", icon: "🌱" },
  scythe: { name: "Foice", icon: "🌙" }
};
const MIN = 60 * 1000;
export const WET_MS = 30 * MIN; // uma rega dura até a planta mais demorada ficar pronta
export const TREE_WET_MS = 12 * 60 * MIN; // uma rega na árvore do vaso vale 12 horas (só dá para regar de novo depois)
export const TREE_WET = 1.5; // árvore regada: cresce e carrega 1,5x mais rápido
export const DRY_RATE = 0.5; // na terra seca cresce na metade da velocidade

// O dinheiro vem devagar, e vale nesta ordem: planta da horta > fruta > mato e florzinha.
// seed = preço da semente · sell = quanto a loja paga pela colheita
// drop = [mínimo, máximo] de itens por colheita (sem isso, 1)
export const CROPS = {
  cenoura: { id: "cenoura", name: "Cenoura", icon: "🥕", grow: 10 * MIN, seed: 3, sell: 5 },
  batata: { id: "batata", name: "Batata-doce", icon: "🍠", grow: 20 * MIN, seed: 6, sell: 10 },
  trigo: { id: "trigo", name: "Trigo", icon: "🌾", grow: 15 * MIN, seed: 6, sell: 3, drop: [2, 4] },
  batatinha: { id: "batatinha", name: "Batata", icon: "🥔", grow: 25 * MIN, seed: 8, sell: 13 },
  tomate: { id: "tomate", name: "Tomate", icon: "🍅", grow: 30 * MIN, seed: 11, sell: 17 },
  melao: { id: "melao", name: "Melão", icon: "🍈", grow: 26 * MIN, seed: 9, sell: 14 },
  jerimum: { id: "jerimum", name: "Jerimum", icon: "🎃", grow: 28 * MIN, seed: 10, sell: 15 },
  melancia: { id: "melancia", name: "Melancia", icon: "🍉", grow: 30 * MIN, seed: 12, sell: 18 },
  cana: { id: "cana", name: "Cana-de-açúcar", icon: "🎋", grow: 22 * MIN, seed: 7, sell: 11 },
  // matos: nascem sozinhos ao regar terra vazia e crescem mais rápido que as plantas (não têm semente)
  capim: { id: "capim", name: "Capim-bravo", icon: "🌿", grow: 4 * MIN, sell: 1, weed: true },
  "dente-de-leao": { id: "dente-de-leao", name: "Dente-de-leão", icon: "🌼", grow: 5 * MIN, sell: 1, weed: true },
  samambaia: { id: "samambaia", name: "Samambaia", icon: "🌿", grow: 6 * MIN, sell: 1, weed: true },
  amora: { id: "amora", name: "Amora-do-mato", icon: "🫐", grow: 7 * MIN, sell: 1, weed: true },
  pitanga: { id: "pitanga", name: "Pitanga", icon: "🔴", grow: 8 * MIN, sell: 1, weed: true },
  laranjinha: { id: "laranjinha", name: "Laranjinha-do-mato", icon: "🟠", grow: 9 * MIN, sell: 1, weed: true }
};
export const CROP_IDS = Object.keys(CROPS).filter((id) => !CROPS[id].weed);
export const WEED_IDS = Object.keys(CROPS).filter((id) => CROPS[id].weed);
export const isWeed = (b) => Boolean(b && CROPS[b.crop].weed);
// materiais de antes, que a lojinha ainda compra
export const CRAFTS = {
  capa: { id: "capa", name: "Capa de livro", price: 120 },
  papel: { id: "papel", name: "Papel", price: 8 },
  tinteiro: { id: "tinteiro", name: "Tinteiro", price: 40 },
  polvora: { id: "polvora", name: "Pólvora", price: 25 }
};
export const CRAFT_IDS = Object.keys(CRAFTS);
// planta gigante: 4 quadradinhos (2 × 2) com a mesma planta têm esta chance de virar uma só
export const BIG_CHANCE = 0.3;
// skill Botânico de quem está jogando: soma na chance de gigante e, às vezes, a rega não gasta água
export const BIG_VALUE = 3; // vale 3 × a planta normal (paga as 4 sementes com uma folga pequena)
export const bigSell = (cropId) => CROPS[cropId].sell * BIG_VALUE;
// húmus de minhoca: um pote vale para um canteiro inteiro, por 12 horas
export const HUMUS_ID = "soil:humus";
export const HUMUS = { id: "humus", name: "Húmus de minhoca", icon: "🪱", price: 100 };
export const HUMUS_MS = 12 * 60 * MIN;
export const HUMUS_WORMS = 10; // minhocas por pote
export const HUMUS_SPEED = 2; // cresce 2 × mais rápido
export const HUMUS_DOUBLE = 0.3; // chance de a colheita vir dobrada
// quem cresceu com húmus ganha uma estrela e vale mais; o que cresce debaixo da terra, mais ainda
const ROOTS = ["cenoura", "batata", "batatinha"];
export const starBonus = (cropId) => (ROOTS.includes(cropId) ? 0.3 : 0.1);
const starPrice = (cropId, base) => Math.max(base + 1, Math.round(base * (1 + starBonus(cropId))));
/** "crop-s:cenoura" (com estrela) → "crop:cenoura" */
export const plainId = (id) => String(id).replace(/^(crop|big|food|flower)-s:/, "$1:");
/** O mesmo item com estrela. */
export const starId = (id) => String(id).replace(":", "-s:");
export const isStar = (id) => plainId(id) !== String(id);
const cropItem = (b, rich = b.rich) => `${isBig(b) ? "big" : "crop"}${rich ? "-s" : ""}:${b.crop}`;
// adubo de esterco: faz crescer na hora. No cesto (só ele entra), rende 100 e vai somando: cada fase de um quadradinho gasta 1
export const DUNG_ID = "soil:esterco";
export const BASKET_ID = "soil:cesto";
export const DUNG = { id: "esterco", name: "Adubo de esterco", icon: "💩", price: 700 };
export const BASKET = { id: "cesto", name: "Cesto de adubo", icon: "🧺", price: 100 };
export const BASKET_FILL = 100;
export const BASKET_USE = 1;
// vasos para pôr pelo mapa: o pote leva uma planta e a jardineira, uma árvore
export const POTS = {
  pote: { id: "pote", name: "Pote", icon: "🪴", price: 30, tree: false },
  jardineira: { id: "jardineira", name: "Jardineira redonda", icon: "🪵", price: 50, tree: true }
};
export const POT_IDS = Object.keys(POTS);
export const POTS_MAX = 80;
export const POT_PLACES = ["out", "in", "canopy"];
export const isBig = (b) => Boolean(b && Number.isInteger(b.big));
// matos da mochila assentados já crescidos (num vaso, num canteiro ou direto na terra): plant.set.
// Os da terra ficam em g.pots como um "vaso" que só existe enquanto tem o mato
export const WILD = "terra";
export const WILD_MAX = 200;
export const WILD_PLACES = ["out", "farm"];
/** O mato deste item da mochila ("crop:capim" ou "crop-s:capim"), ou null. */
export const weedOf = (id) => {
  const [kind, cid] = plainId(id).split(":");
  return kind === "crop" && CROPS[cid]?.weed ? cid : null;
};

// peixes do lago: quanto mais raro, mais difícil (difficulty 0..1) e mais vale
// weight = chance relativa de morder a isca
export const FISH = {
  lambari: { id: "lambari", name: "Lambari", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 1, weight: 44, difficulty: 0.3 },
  neon: { id: "neon", name: "Neon-cardinal", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 2, weight: 30, difficulty: 0.34 },
  tilapia: { id: "tilapia", name: "Tilápia", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 2, weight: 30, difficulty: 0.42 },
  bagre: { id: "bagre", name: "Bagre", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 3, weight: 24, difficulty: 0.46 },
  traira: { id: "traira", name: "Traíra", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 3, weight: 20, difficulty: 0.5 },
  carpa: { id: "carpa", name: "Carpa-dourada", icon: "🐠", rarity: "Incomum", color: "#22c55e", sell: 5, weight: 16, difficulty: 0.58 },
  piranha: { id: "piranha", name: "Piranha-vermelha", icon: "🐟", rarity: "Incomum", color: "#22c55e", sell: 5, weight: 12, difficulty: 0.61 },
  acara: { id: "acara", name: "Acará-bandeira", icon: "🐟", rarity: "Incomum", color: "#22c55e", sell: 6, weight: 10, difficulty: 0.64 },
  tucunare: { id: "tucunare", name: "Tucunaré", icon: "🐟", rarity: "Incomum", color: "#22c55e", sell: 7, weight: 9, difficulty: 0.68 },
  truta: { id: "truta", name: "Truta-arco-íris", icon: "🐠", rarity: "Rara", color: "#3b82f6", sell: 9, weight: 8, difficulty: 0.74 },
  dourado: { id: "dourado", name: "Dourado", icon: "🐟", rarity: "Rara", color: "#3b82f6", sell: 11, weight: 5, difficulty: 0.77 },
  pintado: { id: "pintado", name: "Pintado", icon: "🐟", rarity: "Rara", color: "#3b82f6", sell: 12, weight: 4, difficulty: 0.8 },
  poraque: { id: "poraque", name: "Poraquê", icon: "🐟", rarity: "Épico", color: "#a855f7", sell: 18, weight: 2.5, difficulty: 0.85 },
  lua: { id: "lua", name: "Peixe-lua", icon: "🐡", rarity: "Lendário", color: "#f59e0b", sell: 25, weight: 2, difficulty: 0.9 },
  pirarucu: { id: "pirarucu", name: "Pirarucu", icon: "🐟", rarity: "Lendário", color: "#f59e0b", sell: 30, weight: 1.5, difficulty: 0.93 }
};
export const FISH_IDS = Object.keys(FISH);
export function pickFish(rand = Math.random) {
  const total = FISH_IDS.reduce((a, id) => a + FISH[id].weight, 0);
  let r = rand() * total;
  for (const id of FISH_IDS) {
    r -= FISH[id].weight;
    if (r <= 0) return FISH[id];
  }
  return FISH.lambari;
}

// mangas da copa da árvore-casa: nasce 1 a cada 30 minutos (no máximo 40). Eram maçãs: por isso os nomes no código
export const APPLE_MAX = 40;
export const APPLE_MS = 30 * MIN;
export const APPLE = { id: "maca", name: "Maçã", icon: "🍎", sell: 2 };
/** Frutas e florzinhas das árvores (o nome troca em public/skins/nomes.json). `many` = no aviso, com mais de uma. */
export const FRUITS = {
  "food:maca": Object.assign(APPLE, { many: "maçãs", pick: "Colher maçãs" }),
  "food:manga": { id: "manga", name: "Manga", icon: "🥭", sell: 2, many: "mangas", pick: "Colher mangas" },
  "food:jabuticaba": { id: "jabuticaba", name: "Jabuticaba", icon: "🫐", sell: 2, many: "jabuticabas", pick: "Colher jabuticabas" },
  "food:coco": { id: "coco", name: "Coco", icon: "🥥", sell: 2, many: "cocos", pick: "Colher cocos" },
  "food:pinho-bravo": { id: "pinho-bravo", name: "Frutinha de pinheiro-bravo", icon: "🫐", sell: 2, many: "frutinhas de pinheiro-bravo", pick: "Colher frutinhas" },
  "flower:flor-ipe-amarelo": { id: "flor-ipe-amarelo", name: "Florzinha de ipê-amarelo", icon: "🌼", sell: 1, many: "florzinhas de ipê-amarelo", pick: "Colher florzinhas" },
  "flower:flor-ipe-roxo": { id: "flor-ipe-roxo", name: "Florzinha de ipê-roxo", icon: "🪻", sell: 1, many: "florzinhas de ipê-roxo", pick: "Colher florzinhas" }
};
export const FRUIT_IDS = Object.keys(FRUITS);
/** O que nasce em cada árvore (o pau-ferro só dá madeira). */
export const FRUIT_OF = { coqueiro: "food:coco", macieira: "food:maca", mangueira: "food:manga", jabuticabeira: "food:jabuticaba", "pinheiro-bravo": "food:pinho-bravo", ipe: "flower:flor-ipe-amarelo", "ipe-roxo": "flower:flor-ipe-roxo" };
/** Depois da colheita: flor nasce de novo em 10 minutos, fruta em 30. */
export const regrowMs = (type) => (String(FRUIT_OF[type]).startsWith("flower:") ? 10 : 30) * MIN;
// o que dá para comer com o 3
export const EDIBLE = { "food:maca": "Maçã", "food:manga": "Manga", "food:jabuticaba": "Jabuticaba", "food:coco": "Coco", "food:pinho-bravo": "Frutinha de pinheiro-bravo", "crop:cenoura": "Cenoura", "crop:tomate": "Tomate", "crop:batata": "Batata-doce", "crop:trigo": "Trigo", "crop:batatinha": "Batata", "crop:melao": "Melão", "crop:jerimum": "Jerimum", "crop:melancia": "Melancia", "crop:cana": "Cana-de-açúcar", "crop:amora": "Amora-do-mato", "crop:pitanga": "Pitanga", "crop:laranjinha": "Laranjinha-do-mato" };
Object.keys(EDIBLE).forEach((id) => (EDIBLE[starId(id)] = EDIBLE[id]));
const APPLES_START = 20;
const seedApples = (rand = Math.random) => {
  const a = Array(APPLE_MAX).fill(false);
  let n = 0;
  while (n < APPLES_START) {
    const i = Math.floor(rand() * APPLE_MAX);
    if (!a[i]) {
      a[i] = true;
      n += 1;
    }
  }
  return a;
};

// minérios e skills saíram do jogo: quanto cada um guardado vale em moedas (a ametista, os 600 que ela custava)
const ORE_COINS = { pedra: 2, carvao: 7, ferro: 27, cobre: 16, ouro: 72, ametista: 600 };
const RAW_COINS = { ferro: 21, cobre: 11, ouro: 57, ametista: 600 };
// a madeira e a muda de cada árvore (a muda vira árvore em 12 horas, em 4 fases). Preenchido por nameWoods
export const WOODS = {};
/** Nomes das árvores (dá para trocar em public/skins/nomes.json). */
export const TREE_NAMES = { mangueira: "Mangueira", "pinheiro-bravo": "Pinheiro-bravo", "pau-ferro": "Pau-ferro", jabuticabeira: "Jabuticabeira", macieira: "Macieira", ipe: "Ipê-amarelo", "ipe-roxo": "Ipê-roxo", coqueiro: "Coqueiro" };
// cada árvore tem a madeira e a muda dela
export const WOOD_OF = Object.fromEntries(Object.keys(TREE_NAMES).map((t) => [t, `madeira-${t}`]));
export const SAPLING_OF = Object.fromEntries(Object.keys(TREE_NAMES).map((t) => [t, `muda-${t}`]));
export const nameWoods = (t) => {
  WOODS[WOOD_OF[t]] = { id: WOOD_OF[t], name: `Madeira de ${TREE_NAMES[t].toLowerCase()}`, icon: "🪵", sell: 2 };
  WOODS[SAPLING_OF[t]] = { id: SAPLING_OF[t], name: `Muda de ${TREE_NAMES[t].toLowerCase()}`, icon: "🌱", sell: 2 };
};
Object.keys(TREE_NAMES).forEach(nameWoods);
/** É uma muda? Qual árvore nasce dela (null = a do lugar)? */
export const isSapling = (id) => /^wood:muda-/.test(String(id));
const saplingType = (id) => (TREE_NAMES[String(id).slice(10)] ? String(id).slice(10) : null);
export const REGROW_MS = 12 * 60 * MIN; // quanto a muda leva para virar árvore
const STAGE_MS = REGROW_MS / 3; // cada fase da árvore
export const TREE_STAGES = ["Muda", "Broto", "Árvore jovem", "Árvore adulta"];

export const STAGES = ["Semente", "Broto", "Crescendo", "Pronta para colher"];

/* ---------------- itens ---------------- */
// "crop:<id>" · "seed:<id>"
export function itemInfo(id) {
  if (isStar(id)) {
    const base = itemInfo(plainId(id));
    return { ...base, name: `${base.name} com estrela`, star: true };
  }
  if (POTS[String(id).slice(6)] && String(id).startsWith("decor:")) return { name: POTS[id.slice(6)].name, icon: POTS[id.slice(6)].icon, kind: "decor", pot: id.slice(6) };
  if (id === DUNG_ID) return { name: DUNG.name, icon: DUNG.icon, kind: "dung" };
  if (id === BASKET_ID) return { name: BASKET.name, icon: BASKET.icon, kind: "basket" };
  if (id === HUMUS_ID) return { name: HUMUS.name, icon: HUMUS.icon, kind: "soil" };
  const [kind, cid] = String(id).split(":");
  if (kind === "tool" && TOOL_INFO[cid]) return { ...TOOL_INFO[cid], kind: "tool", tool: cid };
  if (kind === "fish" && FISH[cid]) return { name: FISH[cid].name, icon: FISH[cid].icon, fish: FISH[cid], kind: "fish" };
  if (kind === "bicho" && BICHOS[cid]) return { name: BICHOS[cid].name, icon: BICHOS[cid].icon, fish: BICHOS[cid], kind: "fish" };
  if (FRUITS[id]) return { name: FRUITS[id].name, icon: FRUITS[id].icon, kind };
  if (kind === "potion" && POTIONS[cid]) return { name: `${POTIONS[cid].name} (${starsOf(id)} ${starsOf(id) > 1 ? "estrelas" : "estrela"})`, icon: POTIONS[cid].icon, potion: POTIONS[cid], stars: starsOf(id), kind: "potion" };
  if (id === BOMB_ID) return { name: BOMB.name, icon: BOMB.icon, kind: "bomb" };
  if (kind === "craft" && CRAFTS[cid]) return { name: CRAFTS[cid].name, icon: null, kind: "craft" };
  if (kind === "wood" && WOODS[cid]) return { name: WOODS[cid].name, icon: WOODS[cid].icon, kind: isSapling(id) ? "sapling" : "wood" };
  const c = CROPS[cid];
  if (kind === "big" && c) return { name: `${c.name} gigante`, icon: c.icon, crop: c, kind: "big" };
  if (!c) return { name: id, icon: "❔", kind: "other" };
  if (kind === "seed") return { name: `Semente de ${c.name.toLowerCase()}`, icon: "🌱", crop: c, kind: "seed" };
  return { name: c.name, icon: c.icon, crop: c, kind: "crop" };
}
export const countItem = (g, id) => g.inv.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0);

// nomes de antes (madeira e muda guardadas na bolsa ou no baú). As que não eram de árvore nenhuma viraram de mangueira
const OLD_ITEMS = { "wood:madeira": "wood:madeira-mangueira", "wood:muda": "wood:muda-mangueira", "wood:madeira-pinheiro": "wood:madeira-pinheiro-bravo", "wood:madeira-eucalipto": "wood:madeira-pau-ferro" };
const nowId = (id) => OLD_ITEMS[id] || id;
const validItem = (raw) => {
  const id = plainId(raw);
  if (id === HUMUS_ID || id === DUNG_ID || id === BASKET_ID || (id.startsWith("decor:") && POTS[id.slice(6)])) return true;
  const [kind, cid] = String(id).split(":");
  return (kind === "tool" && TOOL_INFO[cid]) || id === BOMB_ID || (kind === "craft" && CRAFTS[cid]) || FRUITS[id] || (kind === "potion" && POTIONS[cid] && id === potionItem(cid, starsOf(id))) || (kind === "wood" && WOODS[cid]) || (kind === "fish" && FISH[cid]) || (kind === "bicho" && BICHOS[cid]) || ((kind === "crop" || kind === "big") && CROPS[cid]) || (kind === "seed" && CROP_IDS.includes(cid));
};
export function addItem(g, id, n = 1) {
  const inv = g.inv.slice();
  let left = n;
  const isTool = String(id).startsWith("tool:");
  const stack = isTool ? -1 : inv.findIndex((s) => s && s.id === id);
  if (isTool && inv.some((s) => s && s.id === id)) return { g, ok: true };
  if (isTool) left = 1;
  if (stack >= 0) {
    inv[stack] = { ...inv[stack], n: inv[stack].n + left };
    left = 0;
  } else {
    // no primeiro espaço vazio: a barra, depois a mochila
    const empty = inv.findIndex((s, i) => !HANDS.includes(i) && !s);
    if (empty >= 0) {
      inv[empty] = { id, n: left };
      left = 0;
    }
  }
  if (left > 0) return { g, ok: false, msg: "Inventário cheio" };
  return { g: { ...g, inv }, ok: true };
}
export function removeItem(g, id, n = 1) {
  if (countItem(g, id) < n) return { g, ok: false };
  let left = n;
  const inv = g.inv.map((s) => {
    if (!s || s.id !== id || left <= 0) return s;
    const take = Math.min(left, s.n);
    left -= take;
    return s.n - take > 0 ? { ...s, n: s.n - take } : null;
  });
  return { g: { ...g, inv }, ok: true };
}
export function moveSlot(g, from, to) {
  if (from === to) return g;
  const inv = g.inv.slice();
  const a = inv[from];
  const b = inv[to];
  // esterco em cima do cesto (ou o cesto em cima dele): entra no cesto
  if (a && b && ((a.id === DUNG_ID && b.id === BASKET_ID) || (a.id === BASKET_ID && b.id === DUNG_ID))) {
    const r = loadBasket(g, (a.id === DUNG_ID ? a : b).n);
    if (r.ok) return r.g;
  }
  if (a && b && a.id === b.id && !String(a.id).startsWith("tool:")) {
    inv[to] = { ...b, n: a.n + b.n };
    inv[from] = null;
  } else {
    inv[to] = a;
    inv[from] = b;
  }
  return { ...g, inv };
}

/* ---------------- carregar / salvar ---------------- */
const cleanTile = (b) => (b && CROPS[b.crop] ? { crop: b.crop, grown: +b.grown || 0, wetUntil: +b.wetUntil || 0, last: +b.last || Date.now(), ...(b.tried ? { tried: true } : {}), ...(b.rich ? { rich: true } : {}), ...(b.set && CROPS[b.crop].weed ? { set: true } : {}), ...(isBig(b) ? { big: b.big } : {}) } : null);
const cleanTree = (t) => (t && TREE_NAMES[t.type] && Number.isFinite(+t.at) ? { at: +t.at, type: t.type, ...(+t.picked > 0 ? { picked: +t.picked } : {}), ...(+t.last > 0 ? { last: +t.last } : {}), ...(+t.wetUntil > 0 ? { wetUntil: Math.min(+t.wetUntil, Date.now() + TREE_WET_MS) } : {}), ...(t.rich ? { rich: true } : {}) } : null);
const starterInv = () => {
  const inv = Array.from({ length: INV_SIZE }, () => null);
  TOOL_IDS.forEach((t, i) => (inv[i] = { id: `tool:${t}`, n: 1 }));
  inv[HOT_SIZE] = { id: "seed:cenoura", n: 6 };
  inv[HOT_SIZE + 1] = { id: "seed:trigo", n: 4 };
  return inv;
};
const BEDS_ALL = Array.from({ length: BED_COUNT }, (_, b) => b);
const empty = () => ({ pots: [], tiles: Array.from({ length: TILES }, () => null), inv: starterInv(), coins: 30, can: CAN_MAX, seed: "cenoura", apples: seedApples(), applesSeeded: true, appleAt: Date.now(), chest: {}, housePot: false, jabus: {}, levels: { farm: 1 }, tickets: 0, inv2: true, simple: true, orchard: 2 });

// a jardineira leva árvore ou mato
const cleanPlant = (kind, plant) => (POTS[kind]?.tree && !(plant && plant.set) ? cleanTree(plant) : cleanTile(plant));
// o arroz virou batata: o que estava plantado ou guardado continua valendo
export const noRice = (v) => (v ? JSON.parse(JSON.stringify(v).replace(/"((?:[a-z-]+:)?)arroz"/g, '"$1batatinha"')) : v);
const realPots = (pots) => pots.filter((q) => q.kind !== WILD);
// o vaso de samambaia que já vem na biblioteca da casa: aparece uma vez só e é do jogador (pode colher, guardar e mudar de lugar)
const withHousePot = (g, now = Date.now()) => {
  if (g.housePot) return g;
  const at = { where: "in", x: 44, y: 120 };
  const taken = g.pots.some((q) => q.where === "in" && Math.abs(q.y - at.y) < 24 && Math.abs(q.x - at.x) < 40);
  const full = realPots(g.pots).length >= POTS_MAX;
  const pot = { id: "casa", kind: "pote", ...at, plant: { crop: "samambaia", grown: CROPS.samambaia.grow, wetUntil: 0, last: now } };
  return { ...g, housePot: true, pots: taken || full ? g.pots : [pot, ...g.pots] };
};
/* ---------------- o que saiu do jogo volta para quem tinha ---------------- */
// O porão (caldeirão, forja, bigorna e estantes), a mina, a madeireira, a vila, a ponte e as pontas do mapa saíram. Uma vez só (g.simple; os vasos, sempre que sobrar algum):
// os itens que estavam lá vão para o baú e o que foi pago volta em moedas (os materiais, pelo preço de venda).
const worth = (needs) => Object.entries(needs).reduce((a, [id, n]) => a + ORE_COINS[id] * n, 0);
const PAID = {
  pack: [0, 300, 1200, 3200, 11200, 31200, 81200], // até cada nível da mochila
  can: [0, 500, 3000, 12000], // e do regador
  cauldron: 500 + worth({ ferro: 10, pedra: 25 }),
  forge: 100 + worth({ ferro: 40, pedra: 100 }),
  hammer: 400,
  place: [0, 500, 3500], // até cada nível da mina ou da madeireira
  axe: [0, 400 + worth({ cobre: 10 }), 1600 + worth({ cobre: 10, ferro: 12 }), 4600 + worth({ cobre: 10, ferro: 12, ouro: 8 })],
  pick: [0, 400 + worth({ cobre: 10 }), 1100 + worth({ cobre: 10, ferro: 12 }), 1000, 3000, 10000]
};
const HOUSE_END = 486; // e à direita disso, na parte da casa que saiu
const CELLAR_FLOOR = 244; // vasos abaixo disso, dentro de casa, estavam no porão
/** Até onde dá para andar do lado de fora em cada cenário: [esquerda, direita]. */
export const OUT_BOUNDS = { campo: [1010, 3980], ilha: [1290, 4020], praia: [338, 3800] };
const offMap = (q) => q.where === "out" && (+q.x < OUT_BOUNDS[q.scene in OUT_BOUNDS ? q.scene : "campo"][0] || +q.x > OUT_BOUNDS[q.scene in OUT_BOUNDS ? q.scene : "campo"][1]);
const goneSpot = (q) => offMap(q) || ["village", "mine", "woods"].includes(q.where) || (q.where === "in" && (+q.y > CELLAR_FLOOR || +q.x > HOUSE_END));
/** O que o save `v` ainda tinha nesses lugares: { coins, items: { item: quantos } }. */
export function leftBehind(v) {
  const items = {};
  let sold = 0;
  const add = (raw, n) => {
    const id = nowId(String(raw));
    if (n >= 1) sold += goneValue(id) * Math.floor(n);
    if (validItem(id) && n >= 1) items[id] = (items[id] || 0) + Math.floor(n);
  };
  const step = (list, n) => list[Math.max(0, Math.min(list.length - 1, Math.floor(+n) || 0))];
  const obj = (o) => (o && typeof o === "object" ? o : {});
  // vasos e matos: volta o vaso e o que estava nele (saem da lista na mesma hora, então vale sempre)
  (Array.isArray(v.pots) ? v.pots : []).filter((q) => q && !q.town && goneSpot(q)).forEach((q) => {
    if (POTS[q.kind]) add(`decor:${q.kind}`, 1);
    const b = cleanPlant(q.kind, q.plant);
    if (b) add(b.type ? `wood:${SAPLING_OF[b.type]}` : b.set || stageOf(b) === 3 ? cropItem(b, b.rich) : `seed:${b.crop}`, 1);
  });
  // os espaços a mais da mochila melhorada: o que estava neles vai para o baú
  if (v.inv2 && Array.isArray(v.inv)) v.inv.slice(INV_SIZE).forEach((s) => s && !goneValue(s.id) && add(s.id, +s.n));
  sold += step(PAID.pack, v.pack) + step(PAID.can, v.canLv);
  if (v.simple) return { coins: sold, items };
  Object.entries(obj(v.shelves)).forEach(([id, n]) => add(id, n));
  add("ore:carvao", +v.coal);
  (Array.isArray(v.melt) ? v.melt : []).forEach((j) => j && add(`ore:${j.id}`, j.n));
  if (v.anvil) add(`ore:${v.anvil.id}`, v.anvil.n);
  // mudas plantadas nos tocos da madeireira
  (Array.isArray(obj(v.woods).trees) ? v.woods.trees : []).forEach((t) => t && TREE_NAMES[t.type] && add(`wood:${SAPLING_OF[t.type]}`, 1));
  const coins = (v.cauldron ? PAID.cauldron : 0) + (v.forge ? PAID.forge : 0) + (v.hammer ? PAID.hammer : 0)
    + step(PAID.place, obj(v.levels).mine - 1) + step(PAID.place, obj(v.levels).woods - 1) + step(PAID.axe, obj(v.tools).axe) + step(PAID.pick, obj(v.tools).pick);
  return { coins: coins + sold, items };
}
// picados, corantes, essências e minérios não existem mais: o que ainda estiver guardado vira moedas
const goneValue = (id) => {
  const [kind, cid] = String(id).split(":");
  if (kind === "ore" || kind === "melt") return ORE_COINS[cid] || 0;
  if (kind === "raw") return RAW_COINS[cid] || 0;
  if (kind === "dye") return 6;
  const sell = (FRUITS[`food:${cid}`] || CROPS[cid])?.sell;
  return !sell ? 0 : kind === "prep" ? Math.max(1, Math.floor(sell * 0.5)) : kind === "essence" ? Math.round(sell * 1.5) : 0;
};
/** Moedas de tudo isso na bolsa e no baú, e das ametistas que foram usadas nas skills. */
export function goneCoins(v) {
  const list = [...(Array.isArray(v.inv) ? v.inv : []).filter(Boolean).map((s) => [s.id, s.n]), ...Object.entries((typeof v.chest === "object" && v.chest) || {})];
  return list.reduce((a, [id, n]) => (n > 0 ? a + goneValue(id) * Math.floor(n) : a), Math.max(0, Math.floor(+v.skillGems || 0)) * ORE_COINS.ametista);
}
export function loadGarden() {
  const v = noRice(loadJSON(KEY, null));
  if (!v) return withHousePot(empty());
  let out = empty();
  const list = Array.isArray(v.tiles) ? v.tiles : Array.isArray(v.beds) ? v.beds : [];
  list.slice(0, TILES).forEach((b, i) => (out.tiles[i] = cleanTile(b)));
  // gigante sem os 4 quadradinhos (dados estragados): volta a ser planta normal
  out.tiles = out.tiles.map((b) => {
    if (!isBig(b)) return b;
    if (blockAt(b.big)?.every((k) => out.tiles[k] && out.tiles[k].big === b.big && out.tiles[k].crop === b.crop)) return b;
    const { big: _, ...rest } = b;
    return rest;
  });
  // canteiros com minhocas: { canteiro: até quando }
  out.humus = Object.fromEntries(Object.entries(v.humus && typeof v.humus === "object" ? v.humus : {}).filter(([b, until]) => BEDS_ALL.includes(+b) && +until > 0).map(([b, until]) => [b, Math.min(+until, Date.now() + HUMUS_MS)]));
  out.can = Number.isFinite(+v.can) ? Math.max(0, Math.min(CAN_MAX, +v.can)) : CAN_MAX;
  out.seed = CROP_IDS.includes(v.seed) ? v.seed : "cenoura";
  out.coins = Number.isFinite(+v.coins) ? Math.max(0, Math.floor(+v.coins)) : 30;
  if (Array.isArray(v.inv)) {
    const clean = (s) => (s && s.id && validItem(nowId(s.id)) && s.n > 0 ? { id: nowId(s.id), n: String(s.id).startsWith("tool:") ? 1 : Math.floor(s.n) } : null);
    if (v.inv2) {
      out.inv = Array.from({ length: INV_SIZE }, (_, i) => clean(v.inv[i]));
      // item que trocou de nome e já tinha outro monte igual: junta os dois
      out.inv.forEach((s, i) => {
        if (!s || !OLD_ITEMS[v.inv[i].id]) return;
        const same = out.inv.find((q, k) => k !== i && q && q.id === s.id);
        if (!same) return;
        same.n += s.n;
        out.inv[i] = null;
      });
    }
    else {
      // versão antiga (20 espaços, ferramentas fixas na barra): 1-6 = ferramentas,
      // 7-0 = os 4 primeiros espaços de antes, o resto vai para a mochila
      const old = Array.from({ length: 20 }, (_, i) => clean(v.inv[i]));
      out.inv = [...TOOL_IDS.map((t) => ({ id: `tool:${t}`, n: 1 })), ...old.slice(0, 4), ...old.slice(4), ...Array.from({ length: INV_SIZE }, () => null)].slice(0, INV_SIZE);
    }
  } else if (v.bag) {
    // versão antiga: o que foi colhido vai para o inventário
    Object.entries(v.bag).forEach(([cid, n]) => {
      if (CROPS[cid] && n > 0) out = addItem(out, `crop:${cid}`, Math.floor(n)).g;
    });
  }
  out.apples = Array.from({ length: APPLE_MAX }, (_, i) => Boolean(Array.isArray(v.apples) && v.apples[i]));
  out.appleAt = Number.isFinite(+v.appleAt) && +v.appleAt > 0 ? +v.appleAt : Date.now();
  // primeira vez, ou de quando cabiam só 20: a árvore já começa com várias
  if (!v.applesSeeded || !Array.isArray(v.apples) || v.apples.length < APPLE_MAX) {
    const start = seedApples();
    out.apples = out.apples.map((x, i) => x || start[i]);
  }
  out.applesSeeded = true;
  // árvores do caminho já colhidas: { id: quando }
  out.picked = v.picked && typeof v.picked === "object" ? Object.fromEntries(Object.entries(v.picked).filter(([, at]) => +at > 0).map(([id, at]) => [id, +at])) : {};
  // o pomar entrou no alto e dos lados da horta: os canteiros desceram 3 quadradinhos e foram 4 para a direita, e os matos do chão vão junto
  const down = v.orchard ? 0 : 3 * 32;
  const side = v.orchard === 2 ? 0 : 4 * 32;
  const placed = (Array.isArray(v.pots) ? v.pots : []).map((q) => (q && q.where === "farm" ? { ...q, x: +q.x + side, y: +q.y + down } : q)).filter((q) => q && !q.town && !goneSpot(q) && Number.isFinite(+q.x) && Number.isFinite(+q.y));
  out.pots = [
    ...placed.filter((q) => POTS[q.kind] && POT_PLACES.includes(q.where)).slice(0, POTS_MAX),
    ...placed.filter((q) => q.kind === WILD && WILD_PLACES.includes(q.where) && cleanTile(q.plant)?.set).slice(0, WILD_MAX)
  ].map((q, i) => ({ id: String(q.id || `v${i}`), kind: q.kind, where: q.where, ...(q.scene ? { scene: String(q.scene) } : {}), ...(+q.humus > 0 ? { humus: Math.min(+q.humus, Date.now() + HUMUS_MS) } : {}), x: +q.x, y: +q.y, plant: cleanPlant(q.kind, q.plant) }));
  out.housePot = Boolean(v.housePot);
  out.dung = Math.max(0, Math.floor(+v.dung) || 0);
  // flores da copa já colhidas (as que nasceram de novo saem da lista)
  out.blooms = v.blooms && typeof v.blooms === "object" ? Object.fromEntries(Object.entries(v.blooms).filter(([i, at]) => +i >= 0 && +i < BLOOM_MAX && !ripeAgain(+at, "ipe", Date.now())).map(([i, at]) => [i, +at])) : {};
  out.jabus = v.jabus && typeof v.jabus === "object" ? Object.fromEntries(Object.entries(v.jabus).filter(([i, at]) => JABU_BUNCH[i] && !ripeAgain(+at, "jabuticabeira", Date.now())).map(([i, at]) => [i, +at])) : {};
  out.levels = Object.fromEntries(PLACE_IDS.map((id) => [id, placeLevel(v, id)]));
  out.chest = {};
  if (v.chest && typeof v.chest === "object") {
    Object.entries(v.chest).forEach(([old, n]) => {
      const id = nowId(old);
      if (validItem(id) && n > 0) out.chest[id] = (out.chest[id] || 0) + Math.floor(n);
    });
  }
  // aviso do que voltou: aparece uma vez ao entrar no Santuário
  if (v.moved && typeof v.moved === "object") out.moved = { coins: +v.moved.coins || 0, items: +v.moved.items || 0 };
  {
    const back = leftBehind(v);
    const n = Object.entries(back.items).reduce((a, [id, k]) => {
      out.chest[id] = (out.chest[id] || 0) + k;
      return a + k;
    }, 0);
    out.coins += back.coins;
    if (back.coins || n) out.moved = { coins: (out.moved?.coins || 0) + back.coins, items: (out.moved?.items || 0) + n };
  }
  const gone = goneCoins(v);
  if (gone) {
    out.coins += gone;
    out.moved = { coins: (out.moved?.coins || 0) + gone, items: out.moved?.items || 0 };
  }
  out.fx = activeFx(v.fx); // poções que ainda fazem efeito
  // quando o próximo sapo aparece em cada lago (depois de pegar um)
  out.frogAt = Object.fromEntries(Object.entries((typeof v.frogAt === "object" && v.frogAt) || {}).filter(([, at]) => +at > Date.now()).map(([k, at]) => [k, Math.min(+at, Date.now() + FROG_MS)]));
  out.fishLog = v.fishLog && typeof v.fishLog === "object" ? v.fishLog : {};
  out.inv2 = true;
  // nenhuma ferramenta some: se não está na bolsa nem no baú, volta para a bolsa
  TOOL_IDS.forEach((t) => {
    const id = `tool:${t}`;
    if (out.inv.some((s) => s && s.id === id) || (out.chest && out.chest[id] > 0)) return;
    const k = out.inv.findIndex((s, i) => !s && !HANDS.includes(i));
    if (k >= 0) out.inv[k] = { id, n: 1 };
    else out.chest[id] = 1; // bolsa cheia: fica guardada no baú
  });
  // o que estava nas mãos vai para a bolsa ou, sem lugar, para o baú
  HANDS.forEach((h) => {
    const s = out.inv[h];
    if (!s) return;
    out.inv[h] = null;
    const r = addItem(out, s.id, s.n);
    if (r.ok) out = r.g;
    else out.chest[s.id] = (out.chest[s.id] || 0) + s.n;
  });
  // tickets do Videogame (o Seu Bartolomeu troca por moedas)
  out.tickets = Number.isFinite(+v.tickets) ? Math.max(0, Math.floor(+v.tickets)) : 0;
  // ⚡ energia dos jogos (ganha sendo produtivo) e recompensas já dadas
  out.rewarded = v.rewarded && typeof v.rewarded === "object" ? v.rewarded : {};
  return withHousePot(out);
}
export const saveGarden = (g) => saveJSON(KEY, g);
/** Bolsa e baú vazios: ficam só as ferramentas. Moedas, plantas e níveis continuam. */
export const clearItems = (g) => ({ ...g, inv: starterInv().map((s) => (s && s.id.startsWith("tool:") ? s : null)), chest: {} });
/** O Santuário do começo, como na primeira vez. */
export const newGarden = () => withHousePot(empty());

export function addFish(g, fishId) {
  const r = addItem(g, `fish:${fishId}`, 1);
  if (!r.ok) return r;
  const log = { ...(g.fishLog || {}) };
  log[fishId] = (log[fishId] || 0) + 1;
  return { g: { ...r.g, fishLog: log }, ok: true };
}

/** Pega o sapo (ou a rã) do lago: outro aparece depois de FROG_MS. */
export const FROG_MS = 5 * MIN;
export const frogOut = (g, lake, now = Date.now()) => !((g.frogAt || {})[lake] > now);
export function catchFrog(g, lake, id, now = Date.now()) {
  if (!BICHOS[id] || !frogOut(g, lake, now)) return { g, ok: false, msg: "Ele já pulou para longe" };
  const r = addItem(g, `bicho:${id}`, 1);
  return r.ok ? { g: { ...r.g, frogAt: { ...g.frogAt, [lake]: now + FROG_MS } }, ok: true } : r;
}

/* ---------------- crescimento ---------------- */
// soma do tempo com a terra molhada (rega OU chuva) entre "last" e agora
function wetTime(b, now, rains) {
  const a0 = b.last;
  const a1 = Math.min(now, b.wetUntil);
  let total = Math.max(0, a1 - a0);
  rains.forEach(([s, e]) => {
    const s1 = Math.max(s, b.last);
    const e1 = Math.min(e, now);
    if (e1 <= s1) return;
    const os = Math.max(s1, a0);
    const oe = Math.min(e1, a1);
    total += e1 - s1 - Math.max(0, oe - os);
  });
  return total;
}
// quanto a planta cresceu entre "last" e agora (`until` = fim do húmus no canteiro dela)
function growth(b, now, rains, until = 0, dry = DRY_RATE) {
  const mid = Math.min(now, until);
  if (mid > b.last) return growth(b, mid, rains, 0, dry) * HUMUS_SPEED + growth({ ...b, last: mid }, now, rains, 0, dry);
  const wet = wetTime(b, now, rains);
  return wet + Math.max(0, now - b.last - wet) * dry;
}
/** Canteiro do quadradinho `i` e até quando as minhocas ficam nele (0 = sem húmus). */
export const bedOf = (i) => Math.floor(i / (BED_COLS * BED_ROWS));
export const humusUntil = (g, i) => (g.humus && g.humus[bedOf(i)]) || 0;
export function tickGarden(g, now = Date.now(), season = "verao") {
  let changed = false;
  const potted = (g.pots || []).map((q) => q.plant || null);
  const oldest = [...g.tiles, ...potted].reduce((m, b) => (b && !b.set ? Math.min(m, b.last || now) : m), now);
  const rains = rainIntervals(oldest, now, season);
  const tiles = g.tiles.map((b, i) => {
    if (!b || b.set) return b;
    const until = humusUntil(g, i);
    const grown = Math.min(CROPS[b.crop].grow, b.grown + growth(b, now, rains, until));
    if (grown === b.grown && b.last === now) return b;
    changed = true;
    // cresceu um pouco que seja com as minhocas: sai com estrela
    const rich = b.rich || (until > b.last && b.grown < CROPS[b.crop].grow);
    return { ...b, grown, last: now, ...(rich ? { rich: true } : {}) };
  });
  // plantas dos potes: crescem igual (dentro de casa a chuva não molha)
  let pots = g.pots;
  potted.forEach((b, i) => {
    if (!b || b.set) return;
    const until = g.pots[i].humus || 0;
    const wet = g.pots[i].where === "in" ? [] : rains;
    let plant;
    if (b.crop) {
      const grown = Math.min(CROPS[b.crop].grow, b.grown + growth(b, now, wet, until));
      if (grown === b.grown && b.last === now) return;
      const rich = b.rich || (until > b.last && b.grown < CROPS[b.crop].grow);
      plant = { ...b, grown, last: now, ...(rich ? { rich: true } : {}) };
    } else {
      // árvore: no seco leva o tempo normal; molhada ou com húmus, o relógio dela anda mais depressa
      const last = b.last || now;
      const extra = growth({ wetUntil: 0, ...b, last }, now, wet, until, 1 / TREE_WET) * TREE_WET - (now - last);
      const rich = b.rich || (until > last && !hasFruit(b, b.type, now));
      if (b.last && extra <= 0 && Boolean(rich) === Boolean(b.rich)) return;
      const key = treeStage(b, now) < 3 ? "at" : "picked";
      plant = { ...b, ...(b[key] ? { [key]: b[key] - Math.max(0, extra) } : {}), last: now, ...(rich ? { rich: true } : {}) };
    }
    changed = true;
    if (pots === g.pots) pots = g.pots.slice();
    pots[i] = { ...g.pots[i], plant };
  });
  // as minhocas foram embora
  const gone = Object.values(g.humus || {}).some((until) => until <= now);
  const humus = gone ? Object.fromEntries(Object.entries(g.humus).filter(([, until]) => until > now)) : g.humus;
  return tickApples(changed || gone ? { ...g, tiles, ...(pots ? { pots } : {}), ...(humus ? { humus } : {}) } : g, now);
}

/* ---------------- mangas da copa ---------------- */
// passa o tempo: a cada 30 minutos nasce uma manga num lugar vazio da copa
export function tickApples(g, now = Date.now(), rand = Math.random) {
  const apples = g.apples || Array(APPLE_MAX).fill(false);
  const at = g.appleAt || now;
  let n = Math.floor((now - at) / APPLE_MS);
  if (n <= 0) return g;
  const next = apples.slice();
  let grew = 0;
  while (n > 0) {
    const free = next.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    if (!free.length) break;
    next[free[Math.floor(rand() * free.length)]] = true;
    n -= 1;
    grew += 1;
  }
  // cheia: o relógio recomeça quando colherem
  const appleAt = next.every(Boolean) ? now : at + grew * APPLE_MS;
  return { ...g, apples: next, appleAt };
}
/* ---------------- florzinhas de ipê da copa ---------------- */
// 120 lugares: as primeiras 60 a vara alcança; as outras, no alto, se colhem no topo da copa.
// Colhida, a flor nasce de novo em 10 minutos. g.blooms = { lugar: quando foi colhida }
export const BLOOM_MAX = 120;
export const HOME_LUCK = 0.01; // chance de vir uma muda, e a mesma de vir um tronco (é de uma em uma)
const BLOOM_ITEM = FRUIT_OF.ipe;
export const bloomOpen = (g, i, now = Date.now()) => ripeAgain(g.blooms && g.blooms[i], "ipe", now);
export const bloomCount = (g, now = Date.now()) => Array.from({ length: BLOOM_MAX }, (_, i) => i).filter((i) => bloomOpen(g, i, now)).length;
// ao colher: com sorte vem uma muda e, à parte, um tronco dessa árvore
function treeLuck(g, type, chance, rand) {
  const out = { g, sapling: null, trunk: null };
  [["sapling", SAPLING_OF], ["trunk", WOOD_OF]].forEach(([key, of]) => {
    const id = `wood:${of[type]}`;
    const r = rand() < chance ? addItem(out.g, id, 1) : { ok: false };
    if (r.ok) Object.assign(out, { g: r.g, [key]: id });
  });
  return out;
}
/** Colhe até `max` flores abertas da lista de lugares. */
export function pickBlooms(g, list, max = 1, now = Date.now(), rand = Math.random) {
  const open = list.filter((i) => i >= 0 && i < BLOOM_MAX && bloomOpen(g, i, now)).slice(0, max);
  if (!open.length) return { g, ok: false, msg: "Ainda não nasceu de novo" };
  const r = addItem(g, BLOOM_ITEM, open.length);
  if (!r.ok) return r;
  const m = treeLuck(r.g, "ipe", HOME_LUCK, rand);
  return { g: { ...m.g, blooms: { ...g.blooms, ...Object.fromEntries(open.map((i) => [i, now])) } }, ok: true, n: open.length, fruit: BLOOM_ITEM, sapling: m.sapling, trunk: m.trunk };
}
/* ---------------- jabuticabas do tronco da casa ---------------- */
// 14 cachos (40 frutas ao todo): a cestinha leva o cacho inteiro e ele nasce de novo em 30 minutos. g.jabus = { cacho: quando foi colhido }
export const JABU_BUNCH = [3, 2, 3, 4, 2, 3, 3, 2, 4, 3, 3, 2, 3, 3];
export const JABU_TOTAL = JABU_BUNCH.reduce((a, n) => a + n, 0);
export const jabuOpen = (g, i, now = Date.now()) => ripeAgain(g.jabus && g.jabus[i], "jabuticabeira", now);
export const jabuCount = (g, now = Date.now()) => JABU_BUNCH.reduce((a, n, i) => a + (jabuOpen(g, i, now) ? n : 0), 0);
export function pickJabu(g, i, now = Date.now(), rand = Math.random) {
  const n = JABU_BUNCH[i];
  if (!n || !jabuOpen(g, i, now)) return { g, ok: false, msg: "Ainda não nasceu de novo" };
  const r = addItem(g, FRUIT_OF.jabuticabeira, n);
  if (!r.ok) return r;
  const m = treeLuck(r.g, "jabuticabeira", HOME_LUCK, rand);
  return { g: { ...m.g, jabus: { ...g.jabus, [i]: now } }, ok: true, n, fruit: FRUIT_OF.jabuticabeira, sapling: m.sapling, trunk: m.trunk };
}
export const appleCount = (g) => (g.apples || []).filter(Boolean).length;
export function pickApple(g, i, rand = Math.random) {
  if (!g.apples || !g.apples[i]) return { g, ok: false };
  const r = addItem(g, "food:manga", 1);
  if (!r.ok) return r;
  const apples = g.apples.slice();
  const wasFull = apples.every(Boolean);
  apples[i] = false;
  const m = treeLuck(r.g, "mangueira", HOME_LUCK, rand);
  return { g: { ...m.g, apples, appleAt: wasFull ? Date.now() : g.appleAt }, ok: true, sapling: m.sapling, trunk: m.trunk };
}
export function eatItem(g, id) {
  if (!EDIBLE[id]) return { g, ok: false, msg: "Isso não dá para comer" };
  const r = removeItem(g, id, 1);
  if (!r.ok) return { g, ok: false, msg: "Acabou" };
  return { g: r.g, ok: true };
}
/* ---------------- categorias dos itens (filtro do baú) ---------------- */
// `icon` = o item que aparece no botão
export const ITEM_CATS = [
  { id: "plantas", name: "Plantas", icon: "crop:cenoura" },
  { id: "frutas", name: "Frutas", icon: "food:manga" },
  { id: "matos", name: "Matos", icon: "crop:samambaia" },
  { id: "sementes", name: "Sementes", icon: "seed:trigo" },
  { id: "peixes", name: "Peixes e bichos", icon: "fish:carpa" },
  { id: "madeira", name: "Madeira", icon: "wood:madeira-mangueira" },
  { id: "pocoes", name: "Poções", icon: "potion:salto" },
  { id: "materiais", name: "Materiais", icon: "craft:papel" },
  { id: "ferramentas", name: "Ferramentas", icon: "tool:scythe" },
  { id: "itens", name: "Itens", icon: "decor:pote" }
];
/** Categoria de um item: frutas inclui as florzinhas; sementes, o saco e as mudas; itens, os vasos e adubos. */
export function catOf(id) {
  const [kind, cid] = plainId(id).split(":");
  if (kind === "crop" || kind === "big") return CROPS[cid]?.weed ? "matos" : "plantas";
  if (kind === "food" || kind === "flower") return "frutas";
  if (kind === "seed" || id === "tool:seed" || isSapling(id)) return "sementes";
  if (kind === "fish" || kind === "bicho") return "peixes";
  if (kind === "wood") return "madeira";
  if (kind === "potion" || kind === "bomb") return "pocoes";
  if (kind === "craft") return "materiais";
  return kind === "tool" ? "ferramentas" : "itens";
}
/** Todos os itens que cabem na bolsa, na ordem das categorias (sem as versões com estrela). */
export const ALL_ITEMS = (() => {
  const all = [
    ...[...CROP_IDS, ...WEED_IDS].map((id) => `crop:${id}`), ...[...CROP_IDS, ...WEED_IDS].map((id) => `big:${id}`), ...FRUIT_IDS,
    ...CROP_IDS.map((id) => `seed:${id}`), ...Object.values(SAPLING_OF).map((id) => `wood:${id}`),
    ...FISH_IDS.map((id) => `fish:${id}`), ...BICHO_IDS.map((id) => `bicho:${id}`),
    ...Object.values(WOOD_OF).map((id) => `wood:${id}`),
    ...POTION_IDS.flatMap((id) => [1, 2, 3].map((n) => potionItem(id, n))), BOMB_ID,
    ...CRAFT_IDS.map((id) => `craft:${id}`),
    ...TOOL_IDS.map((id) => `tool:${id}`), ...POT_IDS.map((id) => `decor:${id}`), HUMUS_ID, DUNG_ID, BASKET_ID
  ];
  return ITEM_CATS.flatMap((c) => all.filter((id) => catOf(id) === c.id));
})();
const ITEM_AT = new Map(ALL_ITEMS.map((id, i) => [id, i]));
/** Arruma uma lista de itens: por categoria e, dentro dela, na ordem do jogo (o com estrela logo depois do normal). */
export const sortItems = (ids) => {
  const at = (id) => (ITEM_AT.get(plainId(id)) ?? 1e4) + (isStar(id) ? 0.5 : 0);
  return [...ids].sort((a, b) => at(a) - at(b));
};
/** Bebe: liga o efeito, ou soma tempo se ele já estava valendo. As estrelas dizem quanto dura. */
export function drinkPotion(g, id, now = Date.now(), stars = 3) {
  if (!POTIONS[id]) return { g, ok: false, msg: "Isso não dá para beber" };
  if (POTIONS[id].heal) return { g, ok: false, msg: "Sua vida está cheia: guarde para as batalhas" };
  const fx = activeFx(g.fx, now);
  if ((fx[id] || 0) >= now + POTION_MAX - 1000) return { g, ok: false, msg: "O efeito já está no máximo" };
  const r = removeItem(g, potionItem(id, stars), 1);
  if (!r.ok) return { g, ok: false, msg: "Acabou" };
  return { g: { ...r.g, fx: { ...fx, [id]: Math.min(now + POTION_MAX, (fx[id] || now) + STAR_MS[stars]) } }, ok: true };
}
/* ---------------- baú da casa ---------------- */
export const chestTotal = (g) => Object.values(g.chest || {}).reduce((a, n) => a + n, 0);
/** Quantos há na bolsa e no baú. */
export const stockOf = (g, id) => countItem(g, id) + ((g.chest || {})[id] || 0);
/** Gasta `n` da bolsa e, se não der, do baú (quem chama confere com stockOf). */
export function spendItem(g, id, n) {
  const fromBag = Math.min(n, countItem(g, id));
  const out = fromBag ? removeItem(g, id, fromBag).g : g;
  const rest = n - fromBag;
  if (!rest) return out;
  const { [id]: have = 0, ...chest } = out.chest || {};
  return { ...out, chest: have > rest ? { ...chest, [id]: have - rest } : chest };
}
/** Guarda na bolsa; cheia, vai para o baú (nunca se perde). */
export function storeItem(g, id, n) {
  const r = addItem(g, id, n);
  return r.ok ? r.g : { ...g, chest: { ...(g.chest || {}), [id]: ((g.chest || {})[id] || 0) + n } };
}
/** Guarda o monte do espaço `slot` do inventário (ou `n` dele) no baú. */
export function toChest(g, slot, n) {
  const s = g.inv[slot];
  if (!s) return { g, ok: false };
  const take = Math.min(n || s.n, s.n);
  const inv = g.inv.slice();
  inv[slot] = s.n - take > 0 ? { ...s, n: s.n - take } : null;
  const chest = { ...(g.chest || {}) };
  chest[s.id] = (chest[s.id] || 0) + take;
  return { g: { ...g, inv, chest }, ok: true, n: take };
}
/** Tira um item do baú direto para o espaço `slot` (o que estava lá vai para o baú). */
export function chestToSlot(g, id, slot, n) {
  const have = (g.chest || {})[id] || 0;
  if (have <= 0 || slot < 0 || slot >= g.inv.length) return { g, ok: false };
  const isTool = String(id).startsWith("tool:");
  const take = isTool ? 1 : Math.min(n || have, have);
  const inv = g.inv.slice();
  const chest = { ...g.chest };
  const cur = inv[slot];
  if (cur && cur.id === id && !isTool) inv[slot] = { ...cur, n: cur.n + take };
  else {
    if (cur) chest[cur.id] = (chest[cur.id] || 0) + cur.n; // troca de lugar com o baú
    inv[slot] = { id, n: take };
  }
  if (have - take > 0) chest[id] = have - take;
  else delete chest[id];
  return { g: { ...g, inv, chest }, ok: true };
}
/** Tira `n` de um item do baú para o inventário. */
export function fromChest(g, id, n = 1) {
  const have = (g.chest || {})[id] || 0;
  if (have <= 0) return { g, ok: false };
  const take = Math.min(n, have);
  const r = addItem(g, id, take);
  if (!r.ok) return r;
  const chest = { ...g.chest };
  if (have - take > 0) chest[id] = have - take;
  else delete chest[id];
  return { g: { ...r.g, chest }, ok: true, n: take };
}

/* ---------------- árvores ---------------- */
/** Fase da árvore (0 muda · 1 broto · 2 jovem · 3 adulta) ou -1 sem árvore. */
export const treeStage = (t, now = Date.now()) => {
  if (!t) return -1;
  if (t.at === 0) return 3;
  const n = Math.min(3, Math.floor((now - t.at) / STAGE_MS));
  return Math.max(0, n);
};
const ripeAgain = (at, type, now) => !at || now - at >= regrowMs(type) || at > now;
/** A árvore está com frutas (ou flores)? */
export const hasFruit = (t, type, now = Date.now()) => Boolean(FRUIT_OF[type]) && treeStage(t, now) === 3 && ripeAgain(t.picked, type, now);
/** E a árvore do caminho? */
export const groveFull = (g, id, type, now = Date.now()) => ripeAgain(g.picked && g.picked[id], type, now);
// colher com o Num1 dá de 2 a 4 e, bem de vez em quando, uma muda ou um tronco dessa árvore
export const PICK_LUCK = 0.04;
function gather(g, type, rand) {
  const fruit = FRUIT_OF[type];
  const n = 2 + Math.floor(rand() * 3);
  const r = addItem(g, fruit, n);
  if (!r.ok) return r;
  return { ...treeLuck(r.g, type, PICK_LUCK, rand), ok: true, fruit, n };
}
/** Colhe a árvore `b` de um vaso, sem derrubar. */
function pickTree(g, b, now, rand) {
  return hasFruit(b, b.type, now) ? gather(g, b.type, rand) : { g, ok: false, msg: "Ainda não nasceu de novo" };
}
/** Corta a árvore adulta `b` de um vaso: madeira, mudas e, se estava carregada, de 3 a 10 frutas ou flores. */
function chopTree(g, b, now, rand) {
  const wood = 3 + Math.floor(rand() * 3);
  const muda = rand() < 0.35 ? 2 : 1;
  const item = `wood:${WOOD_OF[b.type]}`;
  let r = addItem(g, item, wood);
  if (!r.ok) return r;
  const sapling = `wood:${SAPLING_OF[b.type]}`;
  const r2 = addItem(r.g, sapling, muda);
  if (r2.ok) r = r2;
  const fruit = FRUIT_OF[b.type];
  let fruits = hasFruit(b, b.type, now) ? 3 + Math.floor(rand() * 8) : 0;
  if (fruits) {
    const r3 = addItem(r.g, fruit, fruits);
    if (r3.ok) r = r3;
    else fruits = 0;
  }
  return { g: r.g, ok: true, wood, item, sapling, muda: r2.ok ? muda : 0, fruit, fruits };
}
/** Colhe uma árvore do caminho. */
export function pickGrove(g, id, type, now = Date.now(), rand = Math.random) {
  if (!groveFull(g, id, type, now)) return { g, ok: false, msg: "Ainda não nasceu de novo" };
  const r = gather(g, type, rand);
  return r.ok ? { ...r, g: { ...r.g, picked: { ...g.picked, [id]: now } } } : r;
}

/* ---------------- tickets do Videogame ---------------- */
export const TICKETS_PER_COIN = 10;
export const addTickets = (g, n) => ({ ...g, tickets: Math.max(0, (g.tickets || 0) + Math.floor(+n || 0)) });
// troca tickets por moedas com o Seu Bartolomeu (10 tickets = 1 moeda)
export function tradeTickets(g, coins) {
  const n = Math.floor(+coins || 0);
  const cost = n * TICKETS_PER_COIN;
  if (n <= 0 || (g.tickets || 0) < cost) return { g, ok: false, msg: "Faltam tickets" };
  return { g: { ...g, tickets: g.tickets - cost, coins: (g.coins || 0) + n }, ok: true };
}

export function setCoins(g, n) {
  return { ...g, coins: Math.max(0, Math.floor(+n || 0)) };
}

export const STAGE_AT = [0.2, 0.6, 1]; // quando começa cada fase: broto, crescendo, pronta
/** Quanto falta para ficar pronta (ms) e quanto já cresceu (0 a 1): molhada vai no ritmo normal, seca na metade. */
export function ripeIn(b, now = Date.now(), raining = false, until = 0) {
  const total = CROPS[b.crop].grow;
  // a velocidade só muda quando a terra seca ou o húmus acaba: soma pedaço por pedaço
  const rate = (t) => (raining || t < b.wetUntil ? 1 : DRY_RATE) * (t < until ? HUMUS_SPEED : 1);
  const cuts = [b.wetUntil, until].sort((x, y) => x - y);
  let grown = b.grown;
  let t = b.last;
  while (t < now) {
    const end = Math.min(now, cuts.find((c) => c > t) ?? now);
    grown += (end - t) * rate(t);
    t = end;
  }
  grown = Math.min(total, grown);
  const k = grown / total;
  t = now;
  while (grown < total) {
    const end = cuts.find((c) => c > t) ?? Infinity;
    const need = (total - grown) / rate(t);
    if (t + need <= end) {
      t += need;
      break;
    }
    grown += (end - t) * rate(t);
    t = end;
  }
  return { ms: t - now, k };
}
export const progressOf = (b) => (b ? Math.min(1, b.grown / CROPS[b.crop].grow) : 0);
export const stageOf = (b) => {
  const p = progressOf(b);
  return p >= 1 ? 3 : p >= 0.6 ? 2 : p >= 0.2 ? 1 : 0;
};
// a horta vista de fora tem 8 lugares por canteiro, em 2 fileiras (a gigante ocupa 2): mostra as plantas
// que existem, em ordem; se não couberem, as gigantes primeiro e uma amostra das outras
export const OUT_SLOTS = 8;
export function outsideTiles(tiles, level = 1) {
  const per = BED_COLS * BED_ROWS;
  // do lado de fora são sempre 2 canteiros: eles dividem as plantas de todos os de dentro
  return [0, 1].map((side) => {
    const list = tiles.filter((t, k) => t && k < bedsAt(level) * per && Math.floor(k / per) % 2 === side && (!isBig(t) || t.big === k));
    const big = list.filter(isBig).slice(0, 2);
    const free = OUT_SLOTS - big.length * 2;
    const small = list.filter((t) => !isBig(t));
    const some = small.length <= free ? small : Array.from({ length: free }, (_, i) => small[Math.floor((i * small.length) / free)]);
    return list.filter((t) => big.includes(t) || some.includes(t));
  });
}
export const isWet = (b, now = Date.now(), raining = false) => Boolean(b && (raining || b.wetUntil > now));

const setTile = (g, i, v) => {
  const tiles = g.tiles.slice();
  tiles[i] = v;
  return { ...g, tiles };
};

/* ---------------- plantas gigantes ---------------- */
// os 4 quadradinhos do bloco 2 × 2 cujo canto de cima à esquerda é `i` (null se não cabe no canteiro)
export function blockAt(i) {
  const k = i % (BED_COLS * BED_ROWS);
  if (!Number.isInteger(i) || i < 0 || i >= TILES || k % BED_COLS === BED_COLS - 1 || k >= BED_COLS * (BED_ROWS - 1)) return null;
  return [i, i + 1, i + BED_COLS, i + BED_COLS + 1];
}
/** Os quadradinhos da planta em `i`: os 4 da gigante ou só ele. */
export const tilesOf = (g, i) => (isBig(g.tiles[i]) ? blockAt(g.tiles[i].big) : [i]);
// plantou em `i`: fechou um bloco com a mesma planta? Cada quadradinho só entra em um sorteio
function rollBig(g, i, rand) {
  const crop = g.tiles[i].crop;
  const open = (k) => g.tiles[k] && g.tiles[k].crop === crop && !g.tiles[k].tried && !isBig(g.tiles[k]) && stageOf(g.tiles[k]) < 3;
  const at = [i, i - 1, i - BED_COLS, i - BED_COLS - 1].find((a) => blockAt(a)?.includes(i) && blockAt(a).every(open));
  if (at === undefined) return { g, big: false };
  const block = blockAt(at);
  const big = rand() < BIG_CHANCE;
  // a gigante cresce junto: começa na média do que as 4 já tinham crescido
  const grown = block.reduce((a, k) => a + g.tiles[k].grown, 0) / 4;
  const wetUntil = Math.max(...block.map((k) => g.tiles[k].wetUntil));
  const tiles = g.tiles.slice();
  block.forEach((k) => (tiles[k] = big ? { ...tiles[k], tried: true, big: at, grown, wetUntil } : { ...tiles[k], tried: true }));
  return { g: { ...g, tiles }, big };
}

/* ---------------- ações (cada uma devolve { g, ok, msg }) ---------------- */
export function plantAt(g, i, rand = Math.random) {
  if (i < 0 || i >= TILES) return { g, ok: false };
  const old = g.tiles[i];
  // mato que ainda está crescendo não atrapalha: a semente entra no lugar dele
  if (old && (!isWeed(old) || isBig(old) || stageOf(old) === 3)) return { g, ok: false, msg: isWeed(old) ? "Colha o mato antes de plantar" : "Já tem planta aqui" };
  const seedId = `seed:${g.seed}`;
  if (countItem(g, seedId) <= 0) return { g, ok: false, msg: `Sem sementes de ${CROPS[g.seed].name.toLowerCase()}: compre na lojinha do Seu Bartolomeu` };
  const used = removeItem(g, seedId, 1).g;
  const r = rollBig(setTile(used, i, { crop: g.seed, grown: 0, wetUntil: old ? old.wetUntil : 0, last: Date.now() }), i, rand);
  return { g: r.g, ok: true, big: r.big, crop: g.seed };
}
export function waterAt(g, i, season, rand = Math.random) {
  if (i < 0 || i >= TILES) return { g, ok: false };
  const b = g.tiles[i];
  if (b && stageOf(b) === 3) return { g, ok: false, msg: "Já está pronta: colha com o 1" };
  if (g.can <= 0) return { g, ok: false, msg: "Regador vazio: encha no poço (Num3 com o regador)" };
  const now = Date.now();
  if (!b) {
    // terra vazia: a água faz nascer um mato qualquer
    const crop = WEED_IDS[Math.min(WEED_IDS.length - 1, Math.floor(rand() * WEED_IDS.length))];
    const r = rollBig(setTile(g, i, { crop, grown: 0, wetUntil: now + WET_MS, last: now }), i, rand);
    return { g: { ...r.g, can: g.can - 1 }, ok: true, weed: crop, big: r.big };
  }
  const t = tickGarden(g, now, season);
  // uma regada molha a gigante inteira
  const next = tilesOf(t, i).reduce((a, k) => setTile(a, k, { ...a.tiles[k], wetUntil: now + WET_MS, last: now }), t);
  return { g: { ...next, can: g.can - 1 }, ok: true };
}
// ainda falta água aqui? (terra vazia ou planta crescendo na terra seca)
const thirsty = (b, now) => !b || (stageOf(b) < 3 && !isWet(b, now));
/** Os quadradinhos que o regador segurado molha (2 × 2): o bloco com `i` que tem mais plantas com sede.
    `ahead` = [dc, dr], para onde o personagem olha (desempata). null = ninguém com sede. */
export function thirstyBlock(g, i, ahead = [0, 0], now = Date.now()) {
  if (i < 0 || i >= TILES || g.can <= 0) return null;
  return bestBlock(i, ahead, (k) => thirsty(g.tiles[k], now));
}
// o bloco de 2 × 2 com `i` que tem mais quadradinhos que servem (null = nenhum serve)
function bestBlock(i, [dc, dr], fits) {
  const score = (at) => blockAt(at).filter(fits).length;
  // o bloco começa em `i` (para a direita/baixo) ou um antes (para a esquerda/cima)
  const cols = dc < 0 ? [1, 0] : [0, 1];
  const rows = dr < 0 ? [1, 0] : [0, 1];
  const best = rows
    .flatMap((r) => cols.map((c) => i - c - r * BED_COLS))
    .filter((at) => blockAt(at)?.includes(i))
    .reduce((a, at) => (a === null || score(at) > score(a) ? at : a), null);
  return best !== null && score(best) > 0 ? blockAt(best) : null;
}
// dá para semear aqui? (terra vazia ou mato que ainda está crescendo)
const sowable = (b) => !b || (isWeed(b) && !isBig(b) && stageOf(b) < 3);
/** Onde a semente segurada vai: 2 × 2 certinho com `i`; se não couber, completa 4 com os vazios mais perto do canteiro.
    `first` = quadradinho que o aperto já plantou (conta como um dos 4). null = sem lugar ou sem semente. */
export function sowBlock(g, i, ahead = [0, 0], first = -1) {
  const seeds = countItem(g, `seed:${g.seed}`);
  if (i < 0 || i >= TILES || !seeds) return null;
  const free = (k) => k !== first && sowable(g.tiles[k]);
  const block = bestBlock(i, ahead, (k) => k === first || free(k)) || [];
  const at = (k) => [k % BED_COLS, Math.floor(k / BED_COLS)];
  const [ci, ri] = at(i);
  const far = (k) => Math.hypot(at(k)[0] - ci, at(k)[1] - ri);
  const size = BED_COLS * BED_ROWS;
  const rest = Array.from({ length: size }, (_, k) => bedOf(i) * size + k).filter((k) => !block.includes(k)).sort((a, b) => far(a) - far(b));
  const list = [...block, ...rest].filter(free).slice(0, Math.min(seeds, first >= 0 ? 3 : 4));
  return list.length ? list : null;
}
/** Semeia todos os quadradinhos da lista. */
export function sowAll(g, list, rand = Math.random) {
  let out = g;
  let n = 0;
  let big = false;
  list.forEach((k) => {
    const r = plantAt(out, k, rand);
    if (!r.ok) return;
    out = r.g;
    n += 1;
    big = big || Boolean(r.big);
  });
  return { g: out, ok: n > 0, n, big, crop: g.seed };
}
/** Rega o bloco inteiro de uma vez: 1 de água por planta com sede (a gigante conta como uma). */
export function waterBlock(g, block, season) {
  const now = Date.now();
  let out = g;
  let n = 0;
  block.forEach((k) => {
    if (!thirsty(out.tiles[k], now)) return;
    const r = waterAt(out, k, season);
    if (!r.ok) return;
    out = r.g;
    n += 1;
  });
  return { g: out, ok: n > 0, n };
}
export function harvestAt(g, i, rand = Math.random) {
  const b = g.tiles[i];
  if (!b) return { g, ok: false };
  if (stageOf(b) < 3) return { g, ok: false, msg: `${CROPS[b.crop].name}: ainda crescendo` };
  const rich = tilesOf(g, i).some((k) => g.tiles[k].rich);
  const id = cropItem(b, rich);
  if (b.set) {
    // foi assentado: volta o mesmo item, sem sorteio nenhum
    const back = addItem(g, id, 1);
    return back.ok ? { g: setTile(back.g, i, null), ok: true, crop: b.crop, id, n: 1, set: true } : { g, ok: false, msg: back.msg };
  }
  const double = rich && rand() < HUMUS_DOUBLE; // o húmus às vezes dobra a colheita
  const times = double ? 2 : 1;
  if (isBig(b)) {
    const got = addItem(g, id, times);
    if (!got.ok) return { g, ok: false, msg: got.msg };
    return { g: tilesOf(g, i).reduce((a, k) => setTile(a, k, null), got.g), ok: true, crop: b.crop, id, n: times, big: true, double };
  }
  const [min, max] = CROPS[b.crop].drop || [1, 1];
  const n = (min + Math.floor(rand() * (max - min + 1))) * times;
  const added = addItem(g, id, n);
  if (!added.ok) return { g, ok: false, msg: added.msg };
  let next = setTile(added.g, i, null);
  // às vezes a planta dá uma semente de volta
  let bonus = false;
  if (!isWeed(b) && rand() < 0.15) {
    const s = addItem(next, `seed:${b.crop}`, 1);
    if (s.ok) {
      next = s.g;
      bonus = true;
    }
  }
  return { g: next, ok: true, crop: b.crop, id, n, bonus, double };
}
const REAP_HUMUS = 0.01; // chance por planta: um canteiro cheio (24) devolve um pote em 1 de cada 5 colheitas
/** Foice: colhe tudo o que está pronto nos quadradinhos de `list`; onde havia húmus, às vezes ele volta.
    got = [[item, quantidade], ...] · grown = o mesmo, sem os matos assentados (que só voltam para a mochila) */
export function reapAt(g, list, rand = Math.random) {
  let out = g;
  let msg = null;
  const got = {};
  const grown = {};
  list.forEach((i) => {
    const b = out.tiles[i];
    if (!b || stageOf(b) < 3) return;
    const r = harvestAt(out, i, rand);
    if (!r.ok) {
      msg = r.msg;
      return;
    }
    const rich = !isWeed(b) && tilesOf(out, i).some((k) => out.tiles[k].rich);
    out = r.g;
    got[r.id] = (got[r.id] || 0) + r.n;
    if (!r.set) grown[r.id] = (grown[r.id] || 0) + r.n;
    if (!rich || rand() >= REAP_HUMUS) return;
    const h = addItem(out, HUMUS_ID, 1);
    if (!h.ok) return;
    out = h.g;
    got[HUMUS_ID] = (got[HUMUS_ID] || 0) + 1;
  });
  const items = Object.entries(got);
  return { g: out, ok: items.length > 0, got: items, grown: Object.entries(grown), msg: msg || "Nada pronto para colher aqui" };
}
/** Espalha um pote de húmus no canteiro do quadradinho `i`: as minhocas ficam 12 horas nele (só nele). */
const starred = (b) => (b && b.set && !b.rich ? { ...b, rich: true } : b);
export function humusAt(g, i, now = Date.now(), season) {
  if (i < 0 || i >= TILES) return { g, ok: false, msg: "Coloque o húmus na terra de um canteiro" };
  const until = humusUntil(g, i);
  if (until > now) return { g, ok: false, msg: "Este canteiro já tem minhocas", left: until - now };
  // conta primeiro o que cresceu sem húmus
  const r = removeItem(tickGarden(g, now, season), HUMUS_ID, 1);
  if (!r.ok) return { g, ok: false, msg: "Sem húmus: compre na lojinha do Seu Bartolomeu" };
  // os matos assentados já estão crescidos: ganham a estrela na hora
  const tiles = r.g.tiles.map((b, k) => (bedOf(k) === bedOf(i) ? starred(b) : b));
  return { g: { ...r.g, tiles, humus: { ...r.g.humus, [bedOf(i)]: now + HUMUS_MS } }, ok: true };
}
export const refillCan = (g) => ({ ...g, can: CAN_MAX });
/** Próxima semente que a pessoa tem (ou a próxima da lista, se não tiver nenhuma). */
export const nextSeed = (g) => {
  const owned = CROP_IDS.filter((id) => countItem(g, `seed:${id}`) > 0);
  const list = owned.length ? owned : CROP_IDS;
  const i = list.indexOf(g.seed);
  return { ...g, seed: list[(i + 1) % list.length] };
};

/* ---------------- loja ---------------- */
export function sell(g, cropId, n = 1) {
  return sellItem(g, `crop:${cropId}`, n);
}
const BOMB_SELL = 20;
export const priceOf = (itemId) => {
  if (isStar(itemId)) return starPrice(String(itemId).split(":")[1], priceOf(plainId(itemId)));
  const [kind, cid] = String(itemId).split(":");
  if (FRUITS[itemId]) return FRUITS[itemId].sell;
  if (kind === "craft") return CRAFTS[cid] ? Math.floor(CRAFTS[cid].price / 2) : 0;
  if (itemId === BOMB_ID) return BOMB_SELL;
  if (kind === "potion") return POTIONS[cid] ? potionSell(cid, starsOf(itemId)) : 0;
  if (kind === "wood") return WOODS[cid] ? WOODS[cid].sell : 0;
  if (kind === "big") return CROPS[cid] ? bigSell(cid) : 0;
  if (kind === "bicho") return BICHOS[cid] ? BICHOS[cid].sell : 0;
  return kind === "fish" ? (FISH[cid] ? FISH[cid].sell : 0) : CROPS[cid] ? CROPS[cid].sell : 0;
};
/** O Seu Bartolomeu compra de tudo, pelo preço cheio. */
export function sellItem(g, itemId, n = 1) {
  const r = removeItem(g, itemId, n);
  if (!r.ok) return { g, ok: false, msg: "Você não tem isso para vender" };
  return { g: { ...r.g, coins: g.coins + priceOf(itemId) * n }, ok: true };
}
export function buySeed(g, cropId, n = 1) {
  const price = CROPS[cropId].seed * n;
  if (g.coins < price) return { g, ok: false, msg: "Moedas insuficientes" };
  const r = addItem(g, `seed:${cropId}`, n);
  if (!r.ok) return r;
  return { g: { ...r.g, coins: g.coins - price }, ok: true };
}
export function buyHumus(g, n = 1) {
  const price = HUMUS.price * n;
  if (g.coins < price) return { g, ok: false, msg: "Moedas insuficientes" };
  const r = addItem(g, HUMUS_ID, n);
  return r.ok ? { g: { ...r.g, coins: g.coins - price }, ok: true } : r;
}
export function buyPot(g, kind, n = 1) {
  const price = POTS[kind].price * n;
  if (g.coins < price) return { g, ok: false, msg: "Moedas insuficientes" };
  const r = addItem(g, `decor:${kind}`, n);
  return r.ok ? { g: { ...r.g, coins: g.coins - price }, ok: true } : r;
}

/* ---------------- pote e jardineira (g.pots) ---------------- */
// cada vaso: { id, kind, where, scene (cenário de fora), x, y, plant }. plant = quadradinho da horta ou árvore
const potOf = (g, id) => (g.pots || []).find((q) => q.id === id);
// tirou o mato da terra: não sobra vaso nenhum
const setPlant = (g, id, plant) => ({ ...g, pots: g.pots.flatMap((q) => (q.id !== id ? [q] : q.kind === WILD && !plant ? [] : [{ ...q, plant }])) });
const POT_GAP = { pote: 13, jardineira: 26, [WILD]: 4 }; // metade do espaço que cada um ocupa
// vaso só atrapalha vaso, e mato só atrapalha mato
const crowded = (pots, kind, at) => pots.find((q) => (q.kind === WILD) === (kind === WILD) && q.where === at.where && q.scene === at.scene && Math.abs(q.y - at.y) < 24 && Math.abs(q.x - at.x) < POT_GAP[q.kind] + POT_GAP[kind]);
const freeId = (pots, now) => {
  let id = `v${now.toString(36)}`;
  while (pots.some((q) => q.id === id)) id += "a";
  return id;
};
const grownWeed = (item, now) => ({ crop: weedOf(item), grown: CROPS[weedOf(item)].grow, wetUntil: 0, last: now, set: true, ...(isStar(item) ? { rich: true } : {}) });
/** Assenta um mato da mochila, já crescido. at = { pot } · { tile } (canteiro) · { where, scene, x, y } (na terra) */
export function setWeed(g, item, at, now = Date.now()) {
  if (!weedOf(item)) return { g, ok: false };
  const pots = g.pots || [];
  const q = at.pot ? potOf(g, at.pot) : null;
  if (at.pot && !q) return { g, ok: false };
  if (q ? q.plant : at.tile >= 0 ? g.tiles[at.tile] : false) return { g, ok: false, msg: "Já tem planta aqui" };
  const loose = !q && at.tile === undefined;
  if (loose) {
    if (!WILD_PLACES.includes(at.where)) return { g, ok: false, msg: "Aqui não tem terra: ponha o mato num pote ou numa jardineira" };
    if (pots.filter((x) => x.kind === WILD).length >= WILD_MAX) return { g, ok: false, msg: "Você já plantou matos demais no chão" };
    if (crowded(pots, WILD, at)) return { g, ok: false, msg: "Já tem planta aqui" };
  }
  const r = removeItem(g, item, 1);
  if (!r.ok) return { g, ok: false, msg: "Esse mato acabou" };
  // terra com minhocas: o mato assentado ali já fica com estrela
  const plant = (q ? q.humus : at.tile >= 0 ? humusUntil(g, at.tile) : 0) > now ? starred(grownWeed(item, now)) : grownWeed(item, now);
  if (q) return { g: setPlant(r.g, q.id, plant), ok: true };
  if (!loose) return { g: setTile(r.g, at.tile, plant), ok: true };
  const pot = { id: freeId(pots, now), kind: WILD, where: at.where, ...(at.scene ? { scene: at.scene } : {}), x: Math.round(at.x), y: Math.round(at.y), plant };
  return { g: { ...r.g, pots: [...pots, pot] }, ok: true, pot };
}
/** Põe no chão o vaso `kind` da bolsa. at = { where, scene, x, y } */
export function placePot(g, kind, at, now = Date.now()) {
  const pots = g.pots || [];
  if (!POT_PLACES.includes(at.where)) return { g, ok: false, msg: "Aqui não dá para pôr vasos" };
  if (realPots(pots).length >= POTS_MAX) return { g, ok: false, msg: "Você já pôs vasos demais" };
  if (crowded(pots, kind, at)) return { g, ok: false, msg: "Muito perto de outro vaso" };
  const r = removeItem(g, `decor:${kind}`, 1);
  if (!r.ok) return { g, ok: false, msg: "Acabou: compre na lojinha do Seu Bartolomeu" };
  const pot = { id: freeId(pots, now), kind, where: at.where, ...(at.scene ? { scene: at.scene } : {}), x: Math.round(at.x), y: Math.round(at.y), plant: null };
  return { g: { ...r.g, pots: [...pots, pot] }, ok: true, pot };
}
/** Guarda o vaso vazio de volta na bolsa. */
export function takePot(g, id) {
  const q = potOf(g, id);
  if (!q) return { g, ok: false };
  if (q.plant) return { g, ok: false, msg: "Tire a planta antes de guardar" };
  const r = addItem(g, `decor:${q.kind}`, 1);
  return r.ok ? { g: { ...r.g, pots: g.pots.filter((p) => p.id !== id) }, ok: true, item: `decor:${q.kind}` } : r;
}
/** Planta no vaso: a semente escolhida (pote) ou a muda `sapling` (jardineira; sem dizer qual, a primeira da bolsa). */
export function plantPot(g, id, sapling = null, now = Date.now()) {
  const q = potOf(g, id);
  if (!q) return { g, ok: false };
  if (q.plant) return { g, ok: false, msg: "Já tem planta aqui" };
  if (!POTS[q.kind].tree) {
    if (sapling) return { g, ok: false, msg: "Árvore só cresce na jardineira: no pote, plante sementes" };
    const r = removeItem(g, `seed:${g.seed}`, 1);
    if (!r.ok) return { g, ok: false, msg: `Sem sementes de ${CROPS[g.seed].name.toLowerCase()}: compre na lojinha do Seu Bartolomeu` };
    return { g: setPlant(r.g, id, { crop: g.seed, grown: 0, wetUntil: 0, last: now }), ok: true, item: `seed:${g.seed}` };
  }
  const use = sapling || g.inv.find((s) => s && isSapling(s.id))?.id;
  const r = use ? removeItem(g, use, 1) : { ok: false };
  if (!r.ok) return { g, ok: false, msg: "A jardineira é para árvores: plante uma muda" };
  return { g: setPlant(r.g, id, { at: now, type: saplingType(use) || "mangueira", last: now }), ok: true, item: use };
}
export function waterPot(g, id, now = Date.now()) {
  const b = potOf(g, id)?.plant;
  if (!b) return { g, ok: false, msg: "Plante alguma coisa antes de regar" };
  if (b.type && treeStage(b, now) === 3 && !FRUIT_OF[b.type]) return { g, ok: false, msg: "Esta árvore já cresceu" };
  if (b.type && b.wetUntil > now) return { g, ok: false, msg: "Esta árvore já foi regada", left: b.wetUntil - now };
  if (b.crop && stageOf(b) === 3) return { g, ok: false, msg: "Já está pronta: colha com o 1" };
  if (g.can <= 0) return { g, ok: false, msg: "Regador vazio: encha no poço (Num3 com o regador)" };
  return { g: { ...setPlant(g, id, { ...b, wetUntil: now + (b.type ? TREE_WET_MS : WET_MS), last: now }), can: g.can - 1 }, ok: true };
}
const WILD_HUMUS = 48; // até onde as minhocas chegam no chão
/** Húmus num mato plantado direto na terra: ele e os vizinhos ganham estrela na hora. */
function humusWild(g, q) {
  const near = new Set(g.pots.filter((x) => x.kind === WILD && x.where === q.where && x.scene === q.scene && !x.plant.rich && Math.hypot(x.x - q.x, x.y - q.y) <= WILD_HUMUS).map((x) => x.id));
  if (!near.size) return { g, ok: false, msg: "Os matos daqui já têm estrela" };
  const r = removeItem(g, HUMUS_ID, 1);
  if (!r.ok) return { g, ok: false, msg: "Sem húmus: compre na lojinha do Seu Bartolomeu" };
  return { g: { ...r.g, pots: r.g.pots.map((x) => (near.has(x.id) ? { ...x, plant: starred(x.plant) } : x)) }, ok: true, wild: near.size };
}
/** Solta um pote de húmus no vaso: 12 horas crescendo 2x mais rápido, e a colheita sai com estrela. */
export function humusPot(g, id, now = Date.now()) {
  const q = potOf(g, id);
  if (!q) return { g, ok: false };
  if (q.kind === WILD) return humusWild(g, q);
  if (q.humus > now) return { g, ok: false, msg: "Este vaso já tem minhocas", left: q.humus - now };
  const r = removeItem(g, HUMUS_ID, 1);
  if (!r.ok) return { g, ok: false, msg: "Sem húmus: compre na lojinha do Seu Bartolomeu" };
  return { g: { ...r.g, pots: r.g.pots.map((x) => (x.id === id ? { ...x, humus: now + HUMUS_MS, plant: x.plant && { ...starred(x.plant), last: now } } : x)) }, ok: true };
}
/** Quanto falta para a árvore do vaso crescer ou carregar de novo (0 = nada a esperar). */
export function potTreeIn(q, now = Date.now(), raining = false) {
  const b = q.plant;
  const adult = treeStage(b, now) === 3;
  if (adult && (!FRUIT_OF[b.type] || hasFruit(b, b.type, now))) return 0;
  let need = adult ? regrowMs(b.type) - (now - b.picked) : REGROW_MS - (now - b.at);
  const [wet, until] = [raining ? Infinity : b.wetUntil || 0, q.humus || 0];
  let t = now;
  // a velocidade só muda quando a terra seca ou as minhocas vão embora
  for (const cut of [wet, until].filter((c) => c > now).sort((x, y) => x - y)) {
    const rate = (t < wet ? TREE_WET : 1) * (t < until ? HUMUS_SPEED : 1);
    if (need <= (cut - t) * rate) return t - now + need / rate;
    need -= (cut - t) * rate;
    t = cut;
  }
  return t - now + need;
}
// troca as frutas recém-colhidas pelas com estrela (e, às vezes, em dobro)
function starFruits(g, fruit, n, rand) {
  const double = rand() < HUMUS_DOUBLE;
  const out = removeItem(g, fruit, n);
  const r = out.ok ? addItem(out.g, starId(fruit), n * (double ? 2 : 1)) : out;
  return r.ok ? { g: r.g, fruit: starId(fruit), n: n * (double ? 2 : 1), double } : { g, fruit, n };
}
/** Tempo de uma árvore qualquer: { stage, ms = quanto falta, k = 0 a 1 }. `q` = o vaso dela, se estiver num. */
export function treeTime(b, type, now = Date.now(), q = null, raining = false) {
  const stage = treeStage(b, now);
  const ms = potTreeIn({ humus: q ? q.humus : 0, plant: { ...b, type } }, now, raining);
  const k = !ms ? 1 : stage < 3 ? (now - b.at) / REGROW_MS : (now - b.picked) / regrowMs(type);
  return { stage, ms, k: Math.max(0, Math.min(1, k)) };
}
/** A árvore da casa: quantas mangas, flores e jabuticabas tem e quanto falta para a próxima de cada (0 = cheia). */
export function homeTime(g, now = Date.now()) {
  const apples = appleCount(g);
  const nextIn = (picked, type) => {
    const back = Object.values(picked || {}).map((at) => at + regrowMs(type) - now).filter((ms) => ms > 0);
    return back.length ? Math.min(...back) : 0;
  };
  return { apples, appleIn: apples >= APPLE_MAX ? 0 : Math.max(1, (g.appleAt || now) + APPLE_MS - now), blooms: bloomCount(g, now), bloomIn: nextIn(g.blooms, "ipe"), jabus: jabuCount(g, now), jabuIn: nextIn(g.jabus, "jabuticabeira") };
}
const noStar = ({ rich: _rich, ...b }) => b;
/** Colhe a planta pronta ou as frutas (e flores) da árvore, com as mesmas regras da horta e das árvores do caminho. */
export function harvestPot(g, id, now = Date.now(), rand = Math.random) {
  const b = potOf(g, id)?.plant;
  if (!b) return { g, ok: false };
  if (b.crop) {
    const r = harvestAt({ ...g, tiles: [b] }, 0, rand);
    return r.ok ? { ...r, g: setPlant({ ...r.g, tiles: g.tiles }, id, null) } : { g, ok: false, msg: r.msg };
  }
  const r = pickTree(g, b, now, rand);
  if (!r.ok) return { g, ok: false, msg: r.msg };
  const f = b.rich ? starFruits(r.g, r.fruit, r.n, rand) : { g: r.g };
  return { ...r, ...f, g: setPlant(f.g, id, { ...noStar(b), picked: now, last: now }) };
}
/** Tira o que está no vaso: a árvore adulta vira madeira; o que ainda cresce volta para a bolsa. */
export function clearPot(g, id, now = Date.now(), rand = Math.random) {
  const b = potOf(g, id)?.plant;
  if (!b) return { g, ok: false, msg: "O vaso está vazio" };
  if (b.crop && stageOf(b) === 3) return harvestPot(g, id, now, rand);
  if (b.type && treeStage(b, now) === 3) {
    const r = chopTree(g, b, now, rand);
    if (!r.ok) return { g, ok: false, msg: r.msg };
    const f = b.rich && r.fruits ? starFruits(r.g, r.fruit, r.fruits, rand) : { g: r.g, fruit: r.fruit, n: r.fruits };
    return { ...r, fruit: f.fruit, fruits: f.n, g: setPlant(f.g, id, null) };
  }
  const item = b.crop ? (CROPS[b.crop].weed ? null : `seed:${b.crop}`) : `wood:${SAPLING_OF[b.type]}`;
  const r = item ? addItem(g, item, 1) : { g, ok: true };
  return r.ok ? { g: setPlant(r.g, id, null), ok: true, back: item } : r;
}

/* ---------------- adubo de esterco e o cesto (g.dung = quanto tem no cesto) ---------------- */
export function buyDung(g, n = 1) {
  const price = DUNG.price * n;
  if (g.coins < price) return { g, ok: false, msg: "Moedas insuficientes" };
  const r = addItem(g, DUNG_ID, n);
  return r.ok ? { g: { ...r.g, coins: g.coins - price }, ok: true } : r;
}
export const hasBasket = (g) => countItem(g, BASKET_ID) > 0 || ((g.chest || {})[BASKET_ID] || 0) > 0;
export function buyBasket(g) {
  if (hasBasket(g)) return { g, ok: false, msg: "Você já tem um cesto de adubo" };
  if (g.coins < BASKET.price) return { g, ok: false, msg: "Moedas insuficientes" };
  const r = addItem(g, BASKET_ID, 1);
  return r.ok ? { g: { ...r.g, coins: g.coins - BASKET.price }, ok: true } : r;
}
/** Põe `n` adubos de esterco no cesto: cada um soma 100. */
export function loadBasket(g, n = 1) {
  if (!countItem(g, BASKET_ID)) return { g, ok: false, msg: "Sem cesto: compre na lojinha do Seu Bartolomeu" };
  const r = removeItem(g, DUNG_ID, n);
  if (!r.ok) return { g, ok: false, msg: "Cesto vazio: compre adubo de esterco na lojinha" };
  return { g: { ...r.g, dung: (g.dung || 0) + n * BASKET_FILL }, ok: true, n: n * BASKET_FILL };
}
/** A planta ou árvore deste lugar ainda está crescendo? at = { tile } · { pot } */
export function growing(g, at, now = Date.now()) {
  const b = at.pot ? potOf(g, at.pot)?.plant : g.tiles[at.tile];
  if (!b) return false;
  if (b.crop) return stageOf(b) < 3;
  const stage = treeStage(b, now);
  return stage < 3 && (stage >= 0 || Boolean(b.stump)); // o toco também: já está brotando
}
// cresce na hora: tudo ou, com `step`, só uma fase. n = quadradinhos adubados (a gigante tem 4)
function growNow(g, at, now, step = false) {
  if (!growing(g, at, now)) {
    const b = at.pot ? potOf(g, at.pot)?.plant : at.of ? true : g.tiles[at.tile];
    return { g, ok: false, msg: b ? "Já cresceu tudo" : "Plante alguma coisa antes de adubar" };
  }
  const adult = (t) => ({ ...t, at: now - (step ? Math.max(0, treeStage(t, now)) + 1 : 3) * STAGE_MS });
  // um tiquinho além do limite da fase, para a conta com vírgula não ficar na fase de antes
  const upTo = (b) => (step && stageOf(b) < 2 ? Math.ceil(CROPS[b.crop].grow * [0.2, 0.6][stageOf(b)]) : CROPS[b.crop].grow);
  const full = (b) => ({ ...b, grown: upTo(b), last: now });
  if (at.pot) return { g: { ...g, pots: g.pots.map((q) => (q.id === at.pot ? { ...q, plant: { ...(q.plant.crop ? full(q.plant) : adult(q.plant)), ...(q.humus > now ? { rich: true } : {}) } } : q)) }, ok: true, n: 1 };
  const list = tilesOf(g, at.tile);
  // com as minhocas no canteiro, a estrela continua valendo
  const rich = humusUntil(g, at.tile) > now ? { rich: true } : {};
  return { g: list.reduce((a, k) => setTile(a, k, { ...full(a.tiles[k]), ...rich }), g), ok: true, n: list.length };
}
/** Um adubo de esterco inteiro numa planta ou muda. */
export function dungAt(g, at, now = Date.now()) {
  if (!countItem(g, DUNG_ID)) return { g, ok: false, msg: "Sem adubo de esterco: compre na lojinha do Seu Bartolomeu" };
  const r = growNow(g, at, now);
  return r.ok ? { ...r, g: removeItem(r.g, DUNG_ID, 1).g } : r;
}
/** O cesto derrama numa planta ou muda: ela cresce uma fase e gasta 1 por quadradinho. */
export function spillAt(g, at, now = Date.now()) {
  if (!(g.dung > 0) || !countItem(g, BASKET_ID)) return { g, ok: false, msg: "Cesto vazio" };
  const r = growNow(g, at, now, true);
  return r.ok ? { ...r, g: { ...r.g, dung: Math.max(0, g.dung - BASKET_USE * r.n) } } : r;
}
