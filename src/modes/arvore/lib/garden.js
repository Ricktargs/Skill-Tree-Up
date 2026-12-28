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
   - Moedas: vende a colheita e compra sementes na loja da vila.
========================================================= */
import { TOWN_POTS } from "./townPlots.js";
import { BICHOS, BICHO_IDS } from "./bichos.js";
import { loadJSON, saveJSON } from "./storage";
import { rainIntervals } from "./weather.js";
import { BOMB, BOMB_ID, POTIONS, RECIPES, POTION_IDS, POTION_MAX, STAR_MS, activeFx, potionItem, potionSell, rollBrew, starsOf } from "./potions.js";
import { cleanHunt } from "./hunt.js";
import { gameNow } from '../../../shared/gameDay.js';

const KEY = "eu-sou-arvore-canteiro";
export const BED_COLS = 4;
export const BED_ROWS = 6;
// quantos canteiros cada nível abre (os novos entram no fim: os de antes não mudam de lugar)
const BEDS_AT = [2, 6, 12];
export const BED_COUNT = BEDS_AT[BEDS_AT.length - 1];
// níveis da horta, da mina e da madeireira: preço de cada um em moedas
export const PLACE_IDS = ["farm", "mine", "woods"];
export const MAX_PLACE_LEVEL = 3;
// a horta é mais cara que a mina e a madeireira
export const placeCosts = (place) => (place === "farm" ? [0, 3000, 10000] : [0, 500, 3000]);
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
export const CAN_MAX = 30;
// regadores: o de casa e os 3 do José. area = quadradinhos (largura x altura) que ele molha segurado
export const CANS = [
  { name: "Regador", water: CAN_MAX, area: [2, 2], coins: 0 },
  { name: "Regador de cobre", water: 60, area: [3, 3], coins: 500 },
  { name: "Regador de ferro", water: 120, area: [4, 4], coins: 2500 },
  { name: "Regador de ametista", water: 240, area: [BED_COLS, BED_ROWS], coins: 9000 }
];
export const canLevel = (g) => Math.max(0, Math.min(CANS.length - 1, Math.floor(+(g && g.canLv)) || 0));
export const canMax = (g) => CANS[canLevel(g)].water;
export const canArt = (g) => (canLevel(g) ? `can:${canLevel(g)}` : "can");
/** O próximo regador, com o José: já vem cheio. */
export function upgradeCan(g) {
  const lv = canLevel(g) + 1;
  if (!CANS[lv]) return { g, ok: false, msg: "Já é o melhor regador" };
  if (g.coins < CANS[lv].coins) return { g, ok: false, msg: "Moedas insuficientes" };
  return { g: { ...g, coins: g.coins - CANS[lv].coins, canLv: lv, can: CANS[lv].water }, ok: true };
}
// bolsa: os 10 primeiros espaços são a barra de itens (1 a 0) e os outros 20 a mochila.
// As ferramentas também são itens (tool:...): dá para mover, tirar da barra e guardar no baú.
export const HOT_SIZE = 10;
export const BAG_SIZE = 30; // mochila
export const HAND_R = 9; // mão direita (tecla 0): o último espaço da barra
export const HAND_L = HOT_SIZE + BAG_SIZE; // mão esquerda (tecla '), guardada depois da mochila
export const INV_SIZE = HAND_L + 1;
// mochila melhorada pelo José (coureiro): cada nível traz mais uma fileira. Os espaços novos ficam no fim da lista, depois das mãos.
export const PACK_ROW = 10;
export const PACKS = [
  { name: "Mochila de pano" },
  { name: "Mochila de couro", coins: 300 },
  { name: "Mochila com bolsos", coins: 900 },
  { name: "Mochila reforçada", coins: 2000 },
  { name: "Mochila de viagem", coins: 8000 },
  { name: "Mochila de explorador", coins: 20000 },
  { name: "Mochila lendária", coins: 50000 }
];
export const packLevel = (g) => Math.max(0, Math.min(PACKS.length - 1, Math.floor(+(g && g.pack)) || 0));
export const packSize = (level) => BAG_SIZE + level * PACK_ROW;
/** Os espaços da mochila, na ordem em que aparecem. */
export const packSlots = (g) => [...Array.from({ length: BAG_SIZE }, (_, k) => HOT_SIZE + k), ...Array.from({ length: g.inv.length - INV_SIZE }, (_, k) => INV_SIZE + k)];
export function upgradePack(g) {
  const lv = packLevel(g) + 1;
  if (!PACKS[lv]) return { g, ok: false, msg: "Já é a maior mochila" };
  if (g.coins < PACKS[lv].coins) return { g, ok: false, msg: "Moedas insuficientes" };
  return { g: { ...g, coins: g.coins - PACKS[lv].coins, pack: lv, inv: [...g.inv, ...Array(PACK_ROW).fill(null)] }, ok: true };
}
export const TOOL_IDS = ["weapon", "pick", "axe", "can", "rod", "seed", "scythe"];
const TOOL_INFO = {
  weapon: { name: "Arma", icon: "⚔️" },
  pick: { name: "Picareta", icon: "⛏️" },
  axe: { name: "Machado", icon: "🪓" },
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

// seed = preço da semente · sell = quanto a loja paga pela colheita
// drop = [mínimo, máximo] de itens por colheita (sem isso, 1)
export const CROPS = {
  cenoura: { id: "cenoura", name: "Cenoura", icon: "🥕", grow: 10 * MIN, seed: 8, sell: 10 },
  batata: { id: "batata", name: "Batata-doce", icon: "🍠", grow: 20 * MIN, seed: 12, sell: 16 },
  trigo: { id: "trigo", name: "Trigo", icon: "🌾", grow: 15 * MIN, seed: 10, sell: 5, drop: [2, 4] },
  batatinha: { id: "batatinha", name: "Batata", icon: "🥔", grow: 25 * MIN, seed: 15, sell: 20 },
  tomate: { id: "tomate", name: "Tomate", icon: "🍅", grow: 30 * MIN, seed: 18, sell: 24 },
  melao: { id: "melao", name: "Melão", icon: "🍈", grow: 26 * MIN, seed: 17, sell: 23 },
  jerimum: { id: "jerimum", name: "Jerimum", icon: "🎃", grow: 28 * MIN, seed: 20, sell: 27 },
  melancia: { id: "melancia", name: "Melancia", icon: "🍉", grow: 30 * MIN, seed: 22, sell: 30 },
  cana: { id: "cana", name: "Cana-de-açúcar", icon: "🎋", grow: 22 * MIN, seed: 16, sell: 21 },
  // matos: nascem sozinhos ao regar terra vazia e crescem mais rápido que as plantas (não têm semente)
  capim: { id: "capim", name: "Capim-bravo", icon: "🌿", grow: 4 * MIN, sell: 2, weed: true },
  "dente-de-leao": { id: "dente-de-leao", name: "Dente-de-leão", icon: "🌼", grow: 5 * MIN, sell: 2, weed: true },
  samambaia: { id: "samambaia", name: "Samambaia", icon: "🌿", grow: 6 * MIN, sell: 2, weed: true },
  amora: { id: "amora", name: "Amora-do-mato", icon: "🫐", grow: 7 * MIN, sell: 3, weed: true },
  pitanga: { id: "pitanga", name: "Pitanga", icon: "🔴", grow: 8 * MIN, sell: 3, weed: true },
  laranjinha: { id: "laranjinha", name: "Laranjinha-do-mato", icon: "🟠", grow: 9 * MIN, sell: 3, weed: true }
};
export const CROP_IDS = Object.keys(CROPS).filter((id) => !CROPS[id].weed);
export const WEED_IDS = Object.keys(CROPS).filter((id) => CROPS[id].weed);
export const isWeed = (b) => Boolean(b && CROPS[b.crop].weed);
// o que o José vende além das mochilas: corantes (vão nas poções) e o material dos livros
export const DYES = Object.fromEntries(
  [["vermelho", "#d92c2c"], ["laranja", "#f07a1a"], ["amarelo", "#f4c81e"], ["verde", "#3aa53a"], ["ciano", "#22b8d8"], ["azul", "#2f5fd0"], ["roxo", "#8038c8"], ["rosa", "#f078b8"], ["marrom", "#7a4a26"], ["preto", "#2b2b35"], ["cinza", "#8b93a0"], ["branco", "#f2f0ea"]].map(([id, color]) => [id, { id, name: `Corante ${id}`, color, price: 12 }])
);
export const DYE_IDS = Object.keys(DYES);
export const CRAFTS = {
  capa: { id: "capa", name: "Capa de livro", price: 120 },
  papel: { id: "papel", name: "Papel", price: 8 },
  tinteiro: { id: "tinteiro", name: "Tinteiro", price: 40 },
  polvora: { id: "polvora", name: "Pólvora", price: 25 }
};
export const CRAFT_IDS = Object.keys(CRAFTS);
// cozinha: toda planta tem a versão picada (na tábua, com a faca); no pilão, o picado vira corante da cor dela
export const PREPS = Object.fromEntries(
  [
    ["cenoura", "Raiz de cenoura", "laranja"], ["batata", "Raiz de batata-doce", "roxo"], ["trigo", "Palha de trigo", "amarelo"], ["batatinha", "Casca de batata", "cinza"],
    ["tomate", "Casca de tomate", "vermelho"], ["melao", "Casca de melão", "amarelo"], ["jerimum", "Casca de jerimum", "laranja"], ["melancia", "Casca de melancia", "verde"], ["cana", "Casca de cana", "branco"],
    ["capim", "Raiz de capim-bravo", "verde"], ["dente-de-leao", "Raiz de dente-de-leão", "amarelo"], ["samambaia", "Raiz de samambaia", "verde"], ["amora", "Raiz de amora-do-mato", "azul"], ["pitanga", "Casca de pitanga", "rosa"], ["laranjinha", "Casca de laranjinha", "laranja"],
    ["maca", "Casca de maçã", "vermelho"], ["manga", "Casca de manga", "amarelo"], ["jabuticaba", "Casca de jabuticaba", "preto"], ["coco", "Casca de coco", "marrom"], ["pinho-bravo", "Casca de pinheiro-bravo", "ciano"]
  ].map(([id, name, dye]) => [id, { id, name: `${name} picada`, root: /^(Raiz|Palha)/.test(name), dye }])
);
export const PREP_IDS = Object.keys(PREPS);
export const GRIND = 3; // picados para 1 corante
// planta gigante: 4 quadradinhos (2 × 2) com a mesma planta têm esta chance de virar uma só
export const BIG_CHANCE = 0.3;
// skill Botânico de quem está jogando: soma na chance de gigante e, às vezes, a rega não gasta água
let gardener = { giant: 0, thrift: 0 };
export const setGardener = ({ giant = 0, thrift = 0 } = {}) => { gardener = { giant, thrift }; };
const poured = (g) => g.can - (gardener.thrift > 0 && Math.random() < gardener.thrift ? 0 : 1);
export const BIG_VALUE = 5; // vale 5 × a planta normal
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
// apito de nuvem: chama o Jabu na mata (ele mesmo dá, no primeiro encontro). Não se vende
export const WHISTLE_ID = "jabu:apito-de-nuvem";
export const WHISTLE = { id: "apito-de-nuvem", name: "Apito de nuvem", icon: "☁️" };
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
export const POT_PLACES = ["out", "in", "village", "canopy"];
export const isBig = (b) => Boolean(b && Number.isInteger(b.big));
// matos da mochila assentados já crescidos (num vaso, num canteiro ou direto na terra): plant.set.
// Os da terra ficam em g.pots como um "vaso" que só existe enquanto tem o mato
export const WILD = "terra";
export const WILD_MAX = 200;
export const WILD_PLACES = ["out", "village", "farm", "woods"];
/** O mato deste item da mochila ("crop:capim" ou "crop-s:capim"), ou null. */
export const weedOf = (id) => {
  const [kind, cid] = plainId(id).split(":");
  return kind === "crop" && CROPS[cid]?.weed ? cid : null;
};

// peixes do lago: quanto mais raro, mais difícil (difficulty 0..1) e mais vale
// weight = chance relativa de morder a isca
export const FISH = {
  lambari: { id: "lambari", name: "Lambari", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 5, weight: 44, difficulty: 0.3 },
  neon: { id: "neon", name: "Neon-cardinal", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 6, weight: 30, difficulty: 0.34 },
  tilapia: { id: "tilapia", name: "Tilápia", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 9, weight: 30, difficulty: 0.42 },
  bagre: { id: "bagre", name: "Bagre", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 11, weight: 24, difficulty: 0.46 },
  traira: { id: "traira", name: "Traíra", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 13, weight: 20, difficulty: 0.5 },
  carpa: { id: "carpa", name: "Carpa-dourada", icon: "🐠", rarity: "Incomum", color: "#22c55e", sell: 18, weight: 16, difficulty: 0.58 },
  piranha: { id: "piranha", name: "Piranha-vermelha", icon: "🐟", rarity: "Incomum", color: "#22c55e", sell: 20, weight: 12, difficulty: 0.61 },
  acara: { id: "acara", name: "Acará-bandeira", icon: "🐟", rarity: "Incomum", color: "#22c55e", sell: 22, weight: 10, difficulty: 0.64 },
  tucunare: { id: "tucunare", name: "Tucunaré", icon: "🐟", rarity: "Incomum", color: "#22c55e", sell: 26, weight: 9, difficulty: 0.68 },
  truta: { id: "truta", name: "Truta-arco-íris", icon: "🐠", rarity: "Rara", color: "#3b82f6", sell: 35, weight: 8, difficulty: 0.74 },
  dourado: { id: "dourado", name: "Dourado", icon: "🐟", rarity: "Rara", color: "#3b82f6", sell: 42, weight: 5, difficulty: 0.77 },
  pintado: { id: "pintado", name: "Pintado", icon: "🐟", rarity: "Rara", color: "#3b82f6", sell: 48, weight: 4, difficulty: 0.8 },
  poraque: { id: "poraque", name: "Poraquê", icon: "🐟", rarity: "Épico", color: "#a855f7", sell: 70, weight: 2.5, difficulty: 0.85 },
  lua: { id: "lua", name: "Peixe-lua", icon: "🐡", rarity: "Lendário", color: "#f59e0b", sell: 100, weight: 2, difficulty: 0.9 },
  pirarucu: { id: "pirarucu", name: "Pirarucu", icon: "🐟", rarity: "Lendário", color: "#f59e0b", sell: 120, weight: 1.5, difficulty: 0.93 }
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

// orbes de magia (vão no anel). Só o Casateleportador existe por enquanto.
export const ORBS = {
  casa: { id: "casa", name: "Orbe Casateleportador", icon: "🔮", desc: "Use com a tecla 6: leva você para a porta de casa.", ready: true },
  vento: { id: "vento", name: "Orbe ???", icon: "🔒", desc: "Ainda adormecido. O Mestre Nilson vai contar mais no futuro.", ready: false },
  brasa: { id: "brasa", name: "Orbe ???", icon: "🔒", desc: "Ainda adormecido. O Mestre Nilson vai contar mais no futuro.", ready: false }
};
export const ORB_IDS = Object.keys(ORBS);
// mangas da copa da árvore-casa: nasce 1 a cada 30 minutos (no máximo 40). Eram maçãs: por isso os nomes no código
export const APPLE_MAX = 40;
export const APPLE_MS = 30 * MIN;
export const APPLE = { id: "maca", name: "Maçã", icon: "🍎", sell: 5 };
/** Frutas e florzinhas das árvores (o nome troca em public/skins/nomes.json). `many` = no aviso, com mais de uma. */
export const FRUITS = {
  "food:maca": Object.assign(APPLE, { many: "maçãs", pick: "Colher maçãs" }),
  "food:manga": { id: "manga", name: "Manga", icon: "🥭", sell: 5, many: "mangas", pick: "Colher mangas" },
  "food:jabuticaba": { id: "jabuticaba", name: "Jabuticaba", icon: "🫐", sell: 5, many: "jabuticabas", pick: "Colher jabuticabas" },
  "food:coco": { id: "coco", name: "Coco", icon: "🥥", sell: 5, many: "cocos", pick: "Colher cocos" },
  "food:pinho-bravo": { id: "pinho-bravo", name: "Frutinha de pinheiro-bravo", icon: "🫐", sell: 5, many: "frutinhas de pinheiro-bravo", pick: "Colher frutinhas" },
  "flower:flor-ipe-amarelo": { id: "flor-ipe-amarelo", name: "Florzinha de ipê-amarelo", icon: "🌼", sell: 2, many: "florzinhas de ipê-amarelo", pick: "Colher florzinhas" },
  "flower:flor-ipe-roxo": { id: "flor-ipe-roxo", name: "Florzinha de ipê-roxo", icon: "🪻", sell: 2, many: "florzinhas de ipê-roxo", pick: "Colher florzinhas" }
};
export const FRUIT_IDS = Object.keys(FRUITS);
/** Essências: uma de cada verdura da horta e de cada fruta das árvores. Às vezes vêm na colheita e entram nas poções. */
export const ESSENCES = Object.fromEntries(
  [...CROP_IDS.map((id) => [id, CROPS[id]]), ...FRUIT_IDS.filter((id) => id.startsWith("food:")).map((id) => [id.slice(5), FRUITS[id]])].map(([id, of]) => [id, { id, name: `Essência de ${of.name.toLowerCase()}`, icon: "💧", sell: Math.round(of.sell * 1.5) }])
);
export const ESSENCE_IDS = Object.keys(ESSENCES);
/** Que essência uma colheita pode dar ("crop-s:cenoura", "food:maca"...), ou null. */
export function essenceFrom(item) {
  const [kind, cid] = plainId(String(item)).split(":");
  return ["crop", "big", "food"].includes(kind) && ESSENCES[cid] ? cid : null;
}
/** Quantas essências vêm em `n` itens colhidos: cada um tem a mesma chance (a gigante vale por 4). */
export function rollEssence(item, n, chance, rand = Math.random) {
  if (!essenceFrom(item)) return 0;
  let got = 0;
  for (let i = 0; i < n * (String(item).startsWith("big") ? 4 : 1); i++) got += rand() < chance;
  return got;
}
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

// mina: minérios (quebram com a picareta; cada um volta 12 horas depois de quebrado)
// w = chance relativa de aparecer · os golpes para quebrar dependem da picareta (PICK_LEVELS)
// pedra é a mais comum (mais que todos os minérios juntos); carvão > ferro > cobre > ouro;
// a ametista é muito rara
// `refine` = moedas para refinar 1: esses saem da mina brutos ("raw:<id>") e a Rubi refina ("ore:<id>")
// `price` = quanto vale (o preço de compra) e `raw` = quanto vale bruto. Na venda pagam 10% a menos (na ametista, 20%).
// Comprar bruto + refinar nunca sai mais barato que o preço de venda: senão as moedas não acabavam.
export const sellCut = (id) => (id === "ametista" ? 0.2 : 0.1);
const sellOf = (id, price) => Math.max(1, Math.floor(price * (1 - sellCut(id)) + 1e-6));
export const ORES = {
  pedra: { id: "pedra", name: "Pedra", icon: "🪨", price: 3, w: 56, color: "#9ca3af" },
  carvao: { id: "carvao", name: "Carvão", icon: "⚫", price: 8, w: 20, color: "#111827" },
  ferro: { id: "ferro", name: "Minério de ferro", icon: "⚪", price: 30, raw: 24, refine: 4, w: 12, color: "#e2e8f0" },
  cobre: { id: "cobre", name: "Minério de cobre", icon: "🟠", price: 18, raw: 13, refine: 4, w: 8, color: "#ea580c" },
  ouro: { id: "ouro", name: "Minério de ouro", icon: "🟡", price: 80, raw: 64, refine: 9, w: 3.2, color: "#facc15" },
  ametista: { id: "ametista", name: "Minério de ametista", icon: "💜", price: 600, raw: 480, refine: 15, w: 0.8, color: "#a855f7" }
};
Object.values(ORES).forEach((o) => (o.sell = sellOf(o.id, o.price)));
export const ORE_IDS = Object.keys(ORES);
export const RAW_IDS = ORE_IDS.filter((id) => ORES[id].refine);
const RAW = Object.fromEntries(RAW_IDS.map((id) => [id, { ...ORES[id], name: ORES[id].name.replace("Minério de", "Minério bruto de"), price: ORES[id].raw, sell: sellOf(id, ORES[id].raw) }]));
/** O que cai na bolsa ao quebrar uma pedra da mina. */
export const minedItem = (type) => (RAW[type] ? `raw:${type}` : `ore:${type}`);
/** Tudo que é minério, na ordem das listas: cada bruto antes do refinado. */
export const ORE_ITEMS = ORE_IDS.flatMap((id) => (RAW[id] ? [`raw:${id}`, `ore:${id}`] : [`ore:${id}`]));
const oreOf = (id) => {
  const [kind, cid] = String(id).split(":");
  return (kind === "raw" ? RAW : kind === "ore" ? ORES : {})[cid] || null;
};
const fullOre = (id) => (String(id).includes(":") ? id : `ore:${id}`);
/** Refina `n` minérios brutos do tipo `type`, por poucas moedas cada. */
export function refineOre(g, type, n = 1) {
  if (!RAW[type]) return { g, ok: false, msg: "Esse não precisa refinar" };
  const cost = ORES[type].refine * n;
  if (g.coins < cost) return { g, ok: false, msg: "Moedas insuficientes" };
  const out = removeItem(g, `raw:${type}`, n);
  if (!out.ok) return { g, ok: false, msg: "Você não tem isso" };
  const r = addItem(out.g, `ore:${type}`, n);
  if (!r.ok) return { g, ok: false, msg: "Inventário cheio" };
  return { g: { ...r.g, coins: g.coins - cost }, ok: true };
}
// madeireira: a madeira e a muda de cada árvore (a muda vira árvore em 12 horas, em 4 fases). Preenchido por nameWoods
export const WOODS = {};
/** Nomes das árvores (dá para trocar em public/skins/nomes.json). */
export const TREE_NAMES = { mangueira: "Mangueira", "pinheiro-bravo": "Pinheiro-bravo", "pau-ferro": "Pau-ferro", jabuticabeira: "Jabuticabeira", macieira: "Macieira", ipe: "Ipê-amarelo", "ipe-roxo": "Ipê-roxo", coqueiro: "Coqueiro" };
// cada árvore tem a madeira e a muda dela
export const WOOD_OF = Object.fromEntries(Object.keys(TREE_NAMES).map((t) => [t, `madeira-${t}`]));
export const SAPLING_OF = Object.fromEntries(Object.keys(TREE_NAMES).map((t) => [t, `muda-${t}`]));
export const nameWoods = (t) => {
  WOODS[WOOD_OF[t]] = { id: WOOD_OF[t], name: `Madeira de ${TREE_NAMES[t].toLowerCase()}`, icon: "🪵", sell: 4 };
  WOODS[SAPLING_OF[t]] = { id: SAPLING_OF[t], name: `Muda de ${TREE_NAMES[t].toLowerCase()}`, icon: "🌱", sell: 5 };
};
Object.keys(TREE_NAMES).forEach(nameWoods);
/** É uma muda? Qual árvore nasce dela (null = a do lugar)? */
export const isSapling = (id) => /^wood:muda-/.test(String(id));
const saplingType = (id) => (TREE_NAMES[String(id).slice(10)] ? String(id).slice(10) : null);
export const TREE_HITS = 5;
// ferramentas melhoradas pela Rubi: cada nível tira 1 golpe
export const TOOL_LEVELS = [
  { name: "Básica" },
  { name: "de Cobre", coins: 400, ore: "cobre", n: 10 },
  { name: "de Ferro", coins: 1200, ore: "ferro", n: 12 },
  { name: "de Ouro", coins: 3000, ore: "ouro", n: 8 }
];
// picaretas: quanto mais cara, menos golpes (`hits`) para quebrar qualquer minério.
// Cobre e ferro são melhorias da picareta que você tem; as outras 3 vêm prontas. Tudo na loja da Rubi, dentro da mina.
export const PICK_LEVELS = [
  { name: "Básica", hits: 10 },
  { name: "de Cobre", hits: 8, coins: 400, ore: "cobre", n: 10 },
  { name: "de Ferro", hits: 6, coins: 700, ore: "ferro", n: 12 },
  { name: "de Ouro", hits: 4, coins: 1000, shop: true },
  { name: "de ouro-fundido-com-ametista", hits: 3, coins: 3000, shop: true },
  { name: "de Ametista", hits: 2, coins: 10000, shop: true }
];
export const levelsOf = (tool) => (tool === "pick" ? PICK_LEVELS : TOOL_LEVELS);
export const toolLevel = (g, tool) => Math.max(0, Math.min(levelsOf(tool).length - 1, (g.tools && g.tools[tool]) || 0));
/** Desenho da picareta em cada nível ("pick" é a básica). */
export const pickArt = (level) => (level > 0 ? `pick:${level}` : "pick");
/** `master`: o Mineiro, que já minera com a picareta no nível máximo. */
export const MINER_CRIT = 0.5; // chance de o golpe do Mineiro quebrar o minério na hora
export const oreHits = (g, master = false) => PICK_LEVELS[master ? PICK_LEVELS.length - 1 : toolLevel(g, "pick")].hits;
/** Compra uma picareta pronta da Rubi (não precisa ter as anteriores). */
export function buyPick(g, level) {
  const p = PICK_LEVELS[level];
  if (!p || !p.shop) return { g, ok: false, msg: "Não está à venda" };
  if (toolLevel(g, "pick") >= level) return { g, ok: false, msg: "Você já tem uma igual ou melhor" };
  if (g.coins < p.coins) return { g, ok: false, msg: "Moedas insuficientes" };
  return { g: { ...g, coins: g.coins - p.coins, tools: { ...(g.tools || {}), pick: level } }, ok: true };
}
export const treeHits = (g) => Math.max(2, TREE_HITS - toolLevel(g, "axe"));
export function upgradeTool(g, tool) {
  const lv = toolLevel(g, tool);
  const next = levelsOf(tool)[lv + 1];
  if (!next || next.shop) return { g, ok: false, msg: "Já está no melhor nível" };
  if (g.coins < next.coins) return { g, ok: false, msg: "Moedas insuficientes" };
  if (countItem(g, `ore:${next.ore}`) < next.n) return { g, ok: false, msg: `Precisa de ${next.n} ${ORES[next.ore].name.toLowerCase()}` };
  const r = removeItem(g, `ore:${next.ore}`, next.n);
  return { g: { ...r.g, coins: g.coins - next.coins, tools: { ...(g.tools || {}), [tool]: lv + 1 } }, ok: true };
}
// a Rubi vende minério bruto e refinado pelo que ele vale (a ametista refinada também sai no Traceiro)
export const rubiPrice = (oreId) => oreOf(fullOre(oreId))?.price || 0;
export function sellToRubi(g, oreId, n = 1) {
  const r = removeItem(g, fullOre(oreId), n);
  if (!r.ok) return { g, ok: false, msg: "Você não tem isso" };
  return { g: { ...r.g, coins: g.coins + oreOf(fullOre(oreId)).sell * n }, ok: true };
}
export function buyOre(g, oreId, n = 1) {
  const cost = rubiPrice(oreId) * n;
  if (!cost) return { g, ok: false, msg: "Não está à venda" };
  if (g.coins < cost) return { g, ok: false, msg: "Moedas insuficientes" };
  const r = addItem(g, fullOre(oreId), n);
  if (!r.ok) return { g, ok: false, msg: "Inventário cheio" };
  return { g: { ...r.g, coins: g.coins - cost }, ok: true };
}
export const REGROW_MS = 12 * 60 * MIN; // árvore derrubada e minério quebrado voltam 12 horas depois
const STAGE_MS = REGROW_MS / 3; // cada fase da árvore
export const TREE_STAGES = ["Muda", "Broto", "Árvore jovem", "Árvore adulta"];

export const STAGES = ["Semente", "Broto", "Crescendo", "Pronta para colher"];

/* ---------------- itens ---------------- */
// "weapon" · "crop:<id>" · "seed:<id>"
export function itemInfo(id) {
  if (isStar(id)) {
    const base = itemInfo(plainId(id));
    return { ...base, name: `${base.name} com estrela`, star: true };
  }
  if (POTS[String(id).slice(6)] && String(id).startsWith("decor:")) return { name: POTS[id.slice(6)].name, icon: POTS[id.slice(6)].icon, kind: "decor", pot: id.slice(6) };
  if (id === DUNG_ID) return { name: DUNG.name, icon: DUNG.icon, kind: "dung" };
  if (id === BASKET_ID) return { name: BASKET.name, icon: BASKET.icon, kind: "basket" };
  if (id === WHISTLE_ID) return { name: WHISTLE.name, icon: WHISTLE.icon, kind: "whistle" };
  if (id === HUMUS_ID) return { name: HUMUS.name, icon: HUMUS.icon, kind: "soil" };
  if (id === "weapon") return { name: "Arma", icon: "⚔️", kind: "weapon" };
  const [kind, cid] = String(id).split(":");
  if (kind === "tool" && TOOL_INFO[cid]) return { ...TOOL_INFO[cid], kind: "tool", tool: cid };
  if (kind === "fish" && FISH[cid]) return { name: FISH[cid].name, icon: FISH[cid].icon, fish: FISH[cid], kind: "fish" };
  if (kind === "bicho" && BICHOS[cid]) return { name: BICHOS[cid].name, icon: BICHOS[cid].icon, fish: BICHOS[cid], kind: "fish" };
  if (FRUITS[id]) return { name: FRUITS[id].name, icon: FRUITS[id].icon, kind };
  if (kind === "potion" && POTIONS[cid]) return { name: `${POTIONS[cid].name} (${starsOf(id)} ${starsOf(id) > 1 ? "estrelas" : "estrela"})`, icon: POTIONS[cid].icon, potion: POTIONS[cid], stars: starsOf(id), kind: "potion" };
  if (kind === "essence" && ESSENCES[cid]) return { name: ESSENCES[cid].name, icon: ESSENCES[cid].icon, essence: cid, kind: "essence" };
  if (id === BOMB_ID) return { name: BOMB.name, icon: BOMB.icon, kind: "bomb" };
  if (kind === "prep" && PREPS[cid]) return { name: PREPS[cid].name, icon: null, prep: PREPS[cid], kind: "prep" };
  if (kind === "dye" && DYES[cid]) return { name: DYES[cid].name, icon: null, dye: cid, kind: "dye" };
  if (kind === "craft" && CRAFTS[cid]) return { name: CRAFTS[cid].name, icon: null, kind: "craft" };
  if (kind === "melt" && RAW[cid]) return { name: `Balde de ${cid} derretido`, icon: "🪣", kind: "melt", metal: cid };
  const o = oreOf(id);
  if (o) return { name: o.name, icon: o.icon, ore: o, kind: "ore", raw: kind === "raw" };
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
  if (id === HUMUS_ID || id === DUNG_ID || id === BASKET_ID || id === WHISTLE_ID || (id.startsWith("decor:") && POTS[id.slice(6)])) return true;
  const [kind, cid] = String(id).split(":");
  return (kind === "tool" && TOOL_INFO[cid]) || id === BOMB_ID || (kind === "prep" && PREPS[cid]) || (kind === "dye" && DYES[cid]) || (kind === "craft" && CRAFTS[cid]) || FRUITS[id] || oreOf(id) || (kind === "melt" && RAW[cid]) || (kind === "potion" && POTIONS[cid] && id === potionItem(cid, starsOf(id))) || (kind === "essence" && ESSENCES[cid]) || (kind === "wood" && WOODS[cid]) || (kind === "fish" && FISH[cid]) || (kind === "bicho" && BICHOS[cid]) || ((kind === "crop" || kind === "big") && CROPS[cid]) || (kind === "seed" && CROP_IDS.includes(cid));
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
    // no primeiro espaço vazio: a barra, depois a mochila; as mãos só se o resto estiver cheio
    let empty = inv.findIndex((s, i) => i !== HAND_R && i !== HAND_L && !s);
    if (empty < 0) empty = inv.findIndex((s) => !s);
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
const empty = () => ({ pots: [], tiles: Array.from({ length: TILES }, () => null), inv: starterInv(), coins: 30, can: CAN_MAX, seed: "cenoura", orbs: {}, ring: null, apples: seedApples(), applesSeeded: true, appleAt: Date.now(), chest: {}, housePot: false, mine: { day: "", mined: [] }, woods: { trees: null }, tools: { pick: 0, axe: 0 }, levels: { farm: 1, mine: 1, woods: 1 }, tickets: 0, inv2: true });

// ---- vasos da vila: são dos moradores, que regam sempre e, a cada 12 horas, plantam de novo nos vazios ----
export const TOWN_MS = 12 * 60 * 60000;
const TOWN_FRUIT = ["mangueira", "macieira", "jabuticabeira", "ipe", "ipe-roxo"];
const pick = (list, rand) => list[Math.floor(rand() * list.length)];
// `age` = 0 (plantada agora) a 1 (pronta)
const townPlant = (kind, at, age = 0, rand = Math.random) => {
  if (POTS[kind].tree) return { at: at - Math.round(age * REGROW_MS), type: pick(TOWN_FRUIT, rand), last: at };
  const crop = pick(CROP_IDS, rand);
  return { crop, grown: Math.round(CROPS[crop].grow * age), wetUntil: 0, last: at };
};
// a jardineira leva árvore ou mato
const cleanPlant = (kind, plant) => (POTS[kind]?.tree && !(plant && plant.set) ? cleanTree(plant) : cleanTile(plant));
/** Os vasos da vila: os que já estavam guardados e, na primeira vez, plantas em várias fases. */
function townPots(saved, now, rand = Math.random) {
  return TOWN_POTS.map((q) => {
    const old = saved.find((o) => o && o.id === q.id);
    if (!old) return { ...q, plant: townPlant(q.kind, now, POTS[q.kind].tree ? pick([0.4, 0.7, 1, 1, 1], rand) : rand(), rand) };
    return { ...q, ...(+old.humus > 0 ? { humus: Math.min(+old.humus, now + HUMUS_MS) } : {}), plant: cleanPlant(q.kind, old.plant) };
  });
}
/** Passou a ronda de 12 horas: planta nos vasos da vila que ficaram vazios. */
export function townRound(g, now = Date.now(), rand = Math.random) {
  if (!g.townAt || now - g.townAt < TOWN_MS) return g;
  const at = g.townAt + TOWN_MS; // quem estava vazio foi plantado já na primeira ronda
  const pots = (g.pots || []).map((q) => (q.town && !q.plant ? { ...q, plant: townPlant(q.kind, at, 0, rand) } : q));
  return { ...g, pots, townAt: g.townAt + Math.floor((now - g.townAt) / TOWN_MS) * TOWN_MS };
}
// o arroz virou batata: o que estava plantado ou guardado continua valendo
export const noRice = (v) => (v ? JSON.parse(JSON.stringify(v).replace(/"((?:[a-z-]+:)?)arroz"/g, '"$1batatinha"')) : v);
const realPots = (pots) => pots.filter((q) => !q.town && q.kind !== WILD);
// o vaso de samambaia que já vem na biblioteca da casa: aparece uma vez só e é do jogador (pode colher, guardar e mudar de lugar)
const withHousePot = (g, now = Date.now()) => {
  if (g.housePot) return g;
  const at = { where: "in", x: 44, y: 120 };
  const taken = g.pots.some((q) => q.where === "in" && Math.abs(q.y - at.y) < 24 && Math.abs(q.x - at.x) < 40);
  const full = realPots(g.pots).length >= POTS_MAX;
  const pot = { id: "casa", kind: "pote", ...at, plant: { crop: "samambaia", grown: CROPS.samambaia.grow, wetUntil: 0, last: now } };
  return { ...g, housePot: true, pots: taken || full ? g.pots : [pot, ...g.pots] };
};
export function loadGarden() {
  const v = noRice(loadJSON(KEY, null));
  if (!v) return withHousePot({ ...empty(), pots: townPots([], Date.now()), townAt: Date.now() });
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
  out.canLv = canLevel(v);
  out.can = Number.isFinite(+v.can) ? Math.max(0, Math.min(canMax(out), +v.can)) : canMax(out);
  out.seed = CROP_IDS.includes(v.seed) ? v.seed : "cenoura";
  out.coins = Number.isFinite(+v.coins) ? Math.max(0, Math.floor(+v.coins)) : 30;
  out.pack = Array.isArray(v.inv) && v.inv2 ? packLevel(v) : 0;
  if (Array.isArray(v.inv)) {
    const clean = (s) => (s && s.id && validItem(nowId(s.id)) && s.n > 0 ? { id: nowId(s.id), n: String(s.id).startsWith("tool:") ? 1 : Math.floor(s.n) } : null);
    if (v.inv2) {
      out.inv = Array.from({ length: INV_SIZE + out.pack * PACK_ROW }, (_, i) => clean(v.inv[i]));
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
  out.orbs = v.orbs && typeof v.orbs === "object" ? Object.fromEntries(ORB_IDS.filter((id) => v.orbs[id]).map((id) => [id, true])) : {};
  out.ring = v.ring && out.orbs[v.ring] ? v.ring : null;
  out.apples = Array.from({ length: APPLE_MAX }, (_, i) => Boolean(Array.isArray(v.apples) && v.apples[i]));
  out.appleAt = Number.isFinite(+v.appleAt) && +v.appleAt > 0 ? +v.appleAt : Date.now();
  // primeira vez, ou de quando cabiam só 20: a árvore já começa com várias
  if (!v.applesSeeded || !Array.isArray(v.apples) || v.apples.length < APPLE_MAX) {
    const start = seedApples();
    out.apples = out.apples.map((x, i) => x || start[i]);
  }
  out.applesSeeded = true;
  // quando cada minério foi quebrado. Antes era uma lista por dia: os de hoje contam desde as 4 da manhã
  const old = v.mine && Array.isArray(v.mine.mined) && v.mine.day === todayKey() ? v.mine.mined : [];
  const dawn = gameNow().setHours(4, 0, 0, 0);
  out.mine = { at: Object.fromEntries([...old.map((i) => [i, dawn]), ...Object.entries((v.mine && v.mine.at) || {})].filter(([i, at]) => Number.isInteger(+i) && +at > 0).map(([i, at]) => [i, +at])) };
  out.tools = { pick: Math.max(0, Math.min(PICK_LEVELS.length - 1, Math.floor(+(v.tools && v.tools.pick) || 0))), axe: Math.max(0, Math.min(3, Math.floor(+(v.tools && v.tools.axe) || 0))) };
  out.woods = { trees: v.woods && Array.isArray(v.woods.trees) ? v.woods.trees.map((t) => {
    // toco de antes (sem a hora do corte) começa a brotar agora
    if (t && TREE_NAMES[t.stump]) return { stump: t.stump, at: Number.isFinite(+t.at) ? +t.at : Date.now(), ...(+t.picked > 0 ? { picked: +t.picked } : {}) };
    return t && Number.isFinite(+t.at) ? { at: +t.at, ...(+t.picked > 0 ? { picked: +t.picked } : {}), ...(TREE_NAMES[t.type] ? { type: t.type } : {}) } : null;
  }) : null };
  // árvores do caminho já colhidas: { id: quando }
  out.townAt = +v.townAt > 0 ? Math.min(+v.townAt, Date.now()) : Date.now();
  out.picked = v.picked && typeof v.picked === "object" ? Object.fromEntries(Object.entries(v.picked).filter(([, at]) => +at > 0).map(([id, at]) => [id, +at])) : {};
  const placed = (Array.isArray(v.pots) ? v.pots : []).filter((q) => q && !q.town && Number.isFinite(+q.x) && Number.isFinite(+q.y));
  out.pots = [
    ...placed.filter((q) => POTS[q.kind] && POT_PLACES.includes(q.where)).slice(0, POTS_MAX),
    ...placed.filter((q) => q.kind === WILD && WILD_PLACES.includes(q.where) && cleanTile(q.plant)?.set).slice(0, WILD_MAX)
  ].map((q, i) => ({ id: String(q.id || `v${i}`), kind: q.kind, where: q.where, ...(q.scene ? { scene: String(q.scene) } : {}), ...(+q.humus > 0 ? { humus: Math.min(+q.humus, Date.now() + HUMUS_MS) } : {}), x: +q.x, y: +q.y, plant: cleanPlant(q.kind, q.plant) }));
  out.pots.push(...townPots(Array.isArray(v.pots) ? v.pots : [], Date.now()));
  out.housePot = Boolean(v.housePot);
  out.dung = Math.max(0, Math.floor(+v.dung) || 0);
  // flores da copa já colhidas (as que nasceram de novo saem da lista)
  out.blooms = v.blooms && typeof v.blooms === "object" ? Object.fromEntries(Object.entries(v.blooms).filter(([i, at]) => +i >= 0 && +i < BLOOM_MAX && !ripeAgain(+at, "ipe", Date.now())).map(([i, at]) => [i, +at])) : {};
  out.levels = Object.fromEntries(PLACE_IDS.map((id) => [id, placeLevel(v, id)]));
  out.chest = {};
  if (v.chest && typeof v.chest === "object") {
    Object.entries(v.chest).forEach(([old, n]) => {
      const id = nowId(old);
      if (validItem(id) && n > 0) out.chest[id] = (out.chest[id] || 0) + Math.floor(n);
    });
  }
  out.cauldron = Boolean(v.cauldron); // caldeirão do porão
  out.forge = Boolean(v.forge);
  out.hammer = Boolean(v.hammer);
  out.anvil = v.anvil && MELT_MS[v.anvil.id] && v.anvil.n >= 1 ? { id: v.anvil.id, n: Math.floor(v.anvil.n), hits: Math.max(0, Math.min(ANVIL_HITS - 1, Math.floor(+v.anvil.hits || 0))) } : null;
  out.coal = Math.max(0, Math.floor(+v.coal || 0));
  out.melt = (Array.isArray(v.melt) ? v.melt : []).filter((j) => j && MELT_MS[j.id] && j.n >= 1).map((j) => ({ id: j.id, n: Math.floor(j.n), end: Math.min(+j.end || 0, Date.now() + MELT_MS[j.id]) }));
  out.shelves = Object.fromEntries(Object.entries((typeof v.shelves === "object" && v.shelves) || {}).filter(([id, n]) => validItem(id) && shelfOf(id) && n >= 1).map(([id, n]) => [id, Math.floor(n)]));
  // poções que já deram certo: { poção: melhor resultado em estrelas }
  out.brewed = Object.fromEntries(Object.entries((typeof v.brewed === "object" && v.brewed) || {}).filter(([id, n]) => RECIPES[id] && n >= 1).map(([id, n]) => [id, Math.min(3, Math.floor(n))]));
  out.fx = activeFx(v.fx); // poções que ainda fazem efeito
  out.hunt = cleanHunt(v.hunt); // caçada na mata: essências, melhorias e vitórias
  // quando o próximo sapo aparece em cada lago (depois de pegar um)
  out.frogAt = Object.fromEntries(Object.entries((typeof v.frogAt === "object" && v.frogAt) || {}).filter(([, at]) => +at > Date.now()).map(([k, at]) => [k, Math.min(+at, Date.now() + FROG_MS)]));
  out.fishLog = v.fishLog && typeof v.fishLog === "object" ? v.fishLog : {};
  out.inv2 = true;
  // nenhuma ferramenta some: se não está na bolsa nem no baú, volta para a bolsa
  TOOL_IDS.forEach((t) => {
    const id = `tool:${t}`;
    if (out.inv.some((s) => s && s.id === id) || (out.chest && out.chest[id] > 0)) return;
    let k = out.inv.findIndex((s, i) => !s && i !== HAND_R && i !== HAND_L);
    if (k < 0) k = out.inv.findIndex((s) => !s);
    if (k >= 0) out.inv[k] = { id, n: 1 };
    else out.chest[id] = 1; // bolsa cheia: fica guardada no baú
  });
  // tickets do Videogame (o Alberto, o Anfíbio, troca por moedas)
  out.tickets = Number.isFinite(+v.tickets) ? Math.max(0, Math.floor(+v.tickets)) : 0;
  // ⚡ energia dos jogos (ganha sendo produtivo) e recompensas já dadas
  out.skillGems = Math.max(0, Math.floor(+v.skillGems || 0)); // ametistas já usadas nas skills (heroGems.js)
  out.rewarded = v.rewarded && typeof v.rewarded === "object" ? v.rewarded : {};
  return withHousePot(out);
}
export const saveGarden = (g) => saveJSON(KEY, g);

/* ---------------- anel e orbes ---------------- */
export const giveOrb = (g, id) => ({ g: { ...g, orbs: { ...g.orbs, [id]: true }, ring: g.ring || id }, ok: true });
export const equipRing = (g, id) => (id && !g.orbs[id] ? { g, ok: false } : { g: { ...g, ring: id }, ok: true });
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
export function tickGarden(g0, now = Date.now(), season = "verao") {
  const g = townRound(g0, now);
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
  potted.forEach((b0, i) => {
    if (!b0 || b0.set) return;
    // na vila os moradores não deixam a terra secar
    const b = g.pots[i].town ? { ...b0, wetUntil: now + TREE_WET_MS } : b0;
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
export const HOME_SAPLING = 0.06; // chance de vir uma muda junto (é de uma em uma)
const BLOOM_ITEM = FRUIT_OF.ipe;
export const bloomOpen = (g, i, now = Date.now()) => ripeAgain(g.blooms && g.blooms[i], "ipe", now);
export const bloomCount = (g, now = Date.now()) => Array.from({ length: BLOOM_MAX }, (_, i) => i).filter((i) => bloomOpen(g, i, now)).length;
const homeSapling = (g, type, rand) => {
  const id = `wood:${SAPLING_OF[type]}`;
  const r = rand() < HOME_SAPLING ? addItem(g, id, 1) : { ok: false };
  return { g: r.ok ? r.g : g, sapling: r.ok ? id : null };
};
/** Colhe até `max` flores abertas da lista de lugares. */
export function pickBlooms(g, list, max = 1, now = Date.now(), rand = Math.random) {
  const open = list.filter((i) => i >= 0 && i < BLOOM_MAX && bloomOpen(g, i, now)).slice(0, max);
  if (!open.length) return { g, ok: false, msg: "Ainda não nasceu de novo" };
  const r = addItem(g, BLOOM_ITEM, open.length);
  if (!r.ok) return r;
  const m = homeSapling(r.g, "ipe", rand);
  return { g: { ...m.g, blooms: { ...g.blooms, ...Object.fromEntries(open.map((i) => [i, now])) } }, ok: true, n: open.length, fruit: BLOOM_ITEM, sapling: m.sapling };
}
export const appleCount = (g) => (g.apples || []).filter(Boolean).length;
export function pickApple(g, i, rand = Math.random) {
  if (!g.apples || !g.apples[i]) return { g, ok: false };
  const r = addItem(g, "food:manga", 1);
  if (!r.ok) return r;
  const apples = g.apples.slice();
  const wasFull = apples.every(Boolean);
  apples[i] = false;
  const m = homeSapling(r.g, "mangueira", rand);
  return { g: { ...m.g, apples, appleAt: wasFull ? Date.now() : g.appleAt }, ok: true, sapling: m.sapling };
}
export function eatItem(g, id) {
  if (!EDIBLE[id]) return { g, ok: false, msg: "Isso não dá para comer" };
  const r = removeItem(g, id, 1);
  if (!r.ok) return { g, ok: false, msg: "Acabou" };
  return { g: r.g, ok: true };
}
/* ---------------- papelaria e corantes do José ---------------- */
/** Uma coisa da lojinha dele: "craft:papel" ou "dye:azul". */
export function buyFromJose(g, id, n = 1) {
  const [kind, cid] = String(id).split(":");
  const it = kind === "dye" ? DYES[cid] : kind === "craft" ? CRAFTS[cid] : null;
  return it ? buyItem(g, id, it.price, n) : { g, ok: false, msg: "Não está à venda" };
}
/* ---------------- poções e matos do Traceiro ---------------- */
export const weedPrice = (id) => CROPS[id].sell * 4;
export function buyWeed(g, id, n = 1) {
  if (!CROPS[id] || !CROPS[id].weed) return { g, ok: false, msg: "Não está à venda" };
  return buyItem(g, `crop:${id}`, weedPrice(id), n);
}
export const buyPotion = (g, id, n = 1) => (POTIONS[id] ? buyItem(g, `potion:${id}`, POTIONS[id].price, n) : { g, ok: false, msg: "Não está à venda" });
function buyItem(g, item, price, n) {
  if (g.coins < price * n) return { g, ok: false, msg: "Moedas insuficientes" };
  const r = addItem(g, item, n);
  if (!r.ok) return { g, ok: false, msg: "Inventário cheio" };
  return { g: { ...r.g, coins: g.coins - price * n }, ok: true };
}
/* ---------------- porão: o caldeirão e as estantes ---------------- */
// Pedra é o que mais sai da mina (quase 5 para cada ferro): quem juntou o ferro já tem de sobra as pedras pedidas.
export const CAULDRON = { coins: 500, needs: { "ore:ferro": 10, "ore:pedra": 25 } };
/** Dá para pagar (moedas + materiais da bolsa e do baú)? Devolve o que falta, ou null. */
export const lacks = (g, cost) => {
  if (g.coins < cost.coins) return "Moedas insuficientes";
  const miss = Object.entries(cost.needs).find(([id, n]) => stockOf(g, id) < n);
  return miss ? `Precisa de ${miss[1]} ${oreOf(miss[0]).name.toLowerCase()}${miss[0] === "ore:pedra" ? "s" : ""}` : null;
};
const pay = (g, cost) => ({ ...Object.entries(cost.needs).reduce((o, [id, n]) => spendItem(o, id, n), g), coins: g.coins - cost.coins });
export function buyCauldron(g) {
  const msg = g.cauldron ? "Você já tem um caldeirão" : lacks(g, CAULDRON);
  return msg ? { g, ok: false, msg } : { g: { ...pay(g, CAULDRON), cauldron: true }, ok: true };
}
/* ---------------- porão: a forja ---------------- */
export const FORGE = { coins: 100, needs: { "ore:ferro": 40, "ore:pedra": 100 } };
export const HAMMER_PRICE = 400;
// quanto mais raro, mais demora
export const MELT_MS = { ferro: 3 * 60000, cobre: 5 * 60000, ouro: 7 * 60000, ametista: 10 * 60000 };
export function buyForge(g) {
  const msg = g.forge ? "Você já tem uma forja" : lacks(g, FORGE);
  return msg ? { g, ok: false, msg } : { g: { ...pay(g, FORGE), forge: true }, ok: true };
}
export function buyHammer(g) {
  if (g.hammer) return { g, ok: false, msg: "Você já tem uma marreta" };
  if (g.coins < HAMMER_PRICE) return { g, ok: false, msg: "Moedas insuficientes" };
  return { g: { ...g, coins: g.coins - HAMMER_PRICE, hammer: true }, ok: true };
}
/** O alçapão abre com o caldeirão ou com a forja. */
export const hasCellar = (g) => Boolean(g.cauldron || g.forge);
export const meltOf = (g) => g.melt || []; // fornadas no fogo, quantas quiser
export const coalIn = (g) => g.coal || 0; // carvão que já está dentro da forja
/** Põe carvão na forja, da bolsa ou do baú. */
export function addCoal(g, n = 1) {
  const put = Math.min(n, stockOf(g, "ore:carvao"));
  if (put < 1) return { g, ok: false, msg: "Você não tem carvão" };
  return { g: { ...spendItem(g, "ore:carvao", put), coal: coalIn(g) + put }, ok: true, n: put };
}
/** Tira carvão da forja de volta para a bolsa. */
export function takeCoal(g, n = Infinity) {
  const out = Math.min(n, coalIn(g));
  if (out < 1) return { g, ok: false, msg: "A forja está sem carvão" };
  return { g: { ...storeItem(g, "ore:carvao", out), coal: coalIn(g) - out }, ok: true, n: out };
}
/** Desiste de uma fornada: o minério bruto volta, e o carvão dela fica na forja. */
export function cancelMelt(g, spot, now = Date.now()) {
  const j = meltOf(g)[spot];
  if (!j || j.end <= now) return { g, ok: false, msg: "Esse já derreteu" };
  return { g: { ...storeItem(g, `raw:${j.id}`, j.n), coal: coalIn(g) + j.n, melt: meltOf(g).filter((_, i) => i !== spot) }, ok: true, job: j };
}
/** Quantos dá para fundir agora: 1 carvão da forja para cada minério bruto da bolsa e do baú. */
export const meltRoom = (g, type) => Math.min(stockOf(g, `raw:${type}`), coalIn(g));
/** Põe uma fornada no fogo. */
export function startMelt(g, type, n = 1, now = Date.now()) {
  if (!g.forge) return { g, ok: false, msg: "Você precisa de uma forja" };
  if (!MELT_MS[type] || n < 1 || stockOf(g, `raw:${type}`) < n) return { g, ok: false, msg: "Falta minério bruto" };
  if (coalIn(g) < n) return { g, ok: false, msg: "Falta carvão na forja" };
  const end = now + MELT_MS[type];
  // o mesmo minério posto logo em seguida entra na mesma fornada
  const same = meltOf(g).findIndex((j) => j.id === type && end - j.end < 5000);
  const melt = same < 0 ? [...meltOf(g), { id: type, n, end }] : meltOf(g).map((j, i) => (i === same ? { id: type, n: j.n + n, end } : j));
  return { g: { ...spendItem(g, `raw:${type}`, n), coal: coalIn(g) - n, melt }, ok: true };
}
/** Pega os baldes de metal derretido: o da posição `spot`, ou todos (bolsa cheia: vão para o baú). */
export function takeMelt(g, spot = null, now = Date.now()) {
  const ready = meltOf(g).filter((j, i) => j.end <= now && (spot === null || i === spot));
  if (!ready.length) return { g, ok: false, msg: "Ainda não está pronto" };
  const out = ready.reduce((q, j) => storeItem(q, `melt:${j.id}`, j.n), g);
  return { g: { ...out, melt: meltOf(g).filter((j) => !ready.includes(j)) }, ok: true, jobs: ready };
}
export const ANVIL_HITS = 3; // marretadas para forjar o que está na bigorna
/** Que baldes de metal derretido há na bolsa e no baú. */
export const bucketsOf = (g) => RAW_IDS.filter((id) => stockOf(g, `melt:${id}`));
/** Põe na bigorna todos os baldes desse metal. */
export function putAnvil(g, type) {
  const n = stockOf(g, `melt:${type}`);
  if (!g.forge) return { g, ok: false, msg: "Você precisa de uma forja" };
  if (!g.hammer) return { g, ok: false, msg: "Falta a marreta: a Rubi vende, lá na mina" };
  if (g.anvil) return { g, ok: false, msg: "Já tem um balde na bigorna" };
  if (!n) return { g, ok: false, msg: "Nenhum balde: funda minério bruto na forja" };
  return { g: { ...spendItem(g, `melt:${type}`, n), anvil: { id: type, n, hits: 0 } }, ok: true };
}
/** Uma marretada; na última, o minério fica pronto (`done`). */
export function hitAnvil(g) {
  if (!g.anvil) return { g, ok: false };
  const { id, n, hits } = g.anvil;
  if (hits + 1 < ANVIL_HITS) return { g: { ...g, anvil: { id, n, hits: hits + 1 } }, ok: true, id };
  return { g: { ...storeItem(g, `ore:${id}`, n), anvil: null }, ok: true, id, n, done: true };
}
/* ---------------- cozinha ---------------- */
/** Que picado a planta dá ("crop-s:cenoura", "big:melao", "food:maca"...), ou null. */
export const prepOf = (item) => {
  const [kind, cid] = plainId(item).split(":");
  return ["crop", "big", "food"].includes(kind) && PREPS[cid] ? cid : null;
};
/** Quantos picados cada uma dá: 1; com estrela, 1 a mais; a gigante, 5. */
export const prepYield = (item) => (plainId(item).startsWith("big:") ? BIG_VALUE : 1) + (isStar(item) ? 1 : 0);
/** Tábua e faca: pica `n` plantas da bolsa ou do baú. */
export function chopPlant(g, item, n = 1) {
  const id = prepOf(item);
  if (!id || n < 1 || stockOf(g, item) < n) return { g, ok: false, msg: "Isso não dá para picar" };
  const got = n * prepYield(item);
  return { g: storeItem(spendItem(g, item, n), `prep:${id}`, got), ok: true, item: `prep:${id}`, n: got };
}
/** Pilão: cada 3 picados iguais viram 1 corante (o que sobra fica com você). */
export function grindPrep(g, item, n = GRIND) {
  const p = itemInfo(item).prep;
  const got = Math.floor(Math.min(n, stockOf(g, item)) / GRIND);
  if (!p || got < 1) return { g, ok: false, msg: "O pilão precisa de 3 picados iguais" };
  return { g: storeItem(spendItem(g, item, got * GRIND), `dye:${p.dye}`, got), ok: true, item: `dye:${p.dye}`, n: got };
}
/** Em qual estante o item fica: "matos", "essencias", "materiais", "pocoes" ou null. */
export const shelfOf = (id) => {
  const [kind, cid] = plainId(id).split(":");
  return kind === "potion" || kind === "bomb" ? "pocoes" : kind === "dye" || kind === "craft" ? "materiais" : kind === "essence" ? "essencias" : kind === "prep" || (kind === "crop" && WEED_IDS.includes(cid)) ? "matos" : null;
};
/* ---------------- categorias dos itens (filtro do baú) ---------------- */
// `icon` = o item que aparece no botão
export const ITEM_CATS = [
  { id: "plantas", name: "Plantas", icon: "crop:cenoura" },
  { id: "frutas", name: "Frutas", icon: "food:manga" },
  { id: "matos", name: "Matos", icon: "crop:samambaia" },
  { id: "sementes", name: "Sementes", icon: "seed:trigo" },
  { id: "peixes", name: "Peixes e bichos", icon: "fish:carpa" },
  { id: "minerios", name: "Minérios", icon: "ore:ferro" },
  { id: "madeira", name: "Madeira", icon: "wood:madeira-mangueira" },
  { id: "pocoes", name: "Poções", icon: "essence:tomate" },
  { id: "materiais", name: "Materiais", icon: "dye:vermelho" },
  { id: "ferramentas", name: "Ferramentas", icon: "tool:axe" },
  { id: "itens", name: "Itens", icon: "decor:pote" }
];
/** Categoria de um item: frutas inclui as florzinhas; sementes, o saco e as mudas; poções, as essências; itens, os vasos e adubos. */
export function catOf(id) {
  const [kind, cid] = plainId(id).split(":");
  if (kind === "crop" || kind === "big") return CROPS[cid]?.weed ? "matos" : "plantas";
  if (kind === "food" || kind === "flower") return "frutas";
  if (kind === "seed" || id === "tool:seed" || isSapling(id)) return "sementes";
  if (kind === "fish" || kind === "bicho") return "peixes";
  if (kind === "ore" || kind === "raw" || kind === "melt") return "minerios";
  if (kind === "wood") return "madeira";
  if (kind === "potion" || kind === "essence" || kind === "bomb") return "pocoes";
  if (kind === "prep" || kind === "dye" || kind === "craft") return "materiais";
  return kind === "tool" ? "ferramentas" : "itens";
}
/** Todos os itens que cabem na bolsa, na ordem das categorias (sem as versões com estrela). */
export const ALL_ITEMS = (() => {
  const all = [
    ...[...CROP_IDS, ...WEED_IDS].map((id) => `crop:${id}`), ...[...CROP_IDS, ...WEED_IDS].map((id) => `big:${id}`), ...FRUIT_IDS,
    ...CROP_IDS.map((id) => `seed:${id}`), ...Object.values(SAPLING_OF).map((id) => `wood:${id}`),
    ...FISH_IDS.map((id) => `fish:${id}`), ...BICHO_IDS.map((id) => `bicho:${id}`), ...ORE_ITEMS, ...RAW_IDS.map((id) => `melt:${id}`),
    ...Object.values(WOOD_OF).map((id) => `wood:${id}`),
    ...ESSENCE_IDS.map((id) => `essence:${id}`), ...POTION_IDS.flatMap((id) => [1, 2, 3].map((n) => potionItem(id, n))), BOMB_ID,
    ...PREP_IDS.map((id) => `prep:${id}`), ...DYE_IDS.map((id) => `dye:${id}`), ...CRAFT_IDS.map((id) => `craft:${id}`),
    ...TOOL_IDS.map((id) => `tool:${id}`), ...POT_IDS.map((id) => `decor:${id}`), HUMUS_ID, DUNG_ID, BASKET_ID, WHISTLE_ID
  ];
  return ITEM_CATS.flatMap((c) => all.filter((id) => catOf(id) === c.id));
})();
const ITEM_AT = new Map(ALL_ITEMS.map((id, i) => [id, i]));
/** Arruma uma lista de itens: por categoria e, dentro dela, na ordem do jogo (o com estrela logo depois do normal). */
export const sortItems = (ids) => {
  const at = (id) => (ITEM_AT.get(plainId(id)) ?? 1e4) + (isStar(id) ? 0.5 : 0);
  return [...ids].sort((a, b) => at(a) - at(b));
};
const shelfCount = (g, id) => (g.shelves || {})[id] || 0;
const withShelf = (g, id, n) => {
  const { [id]: _, ...rest } = g.shelves || {};
  return { ...g, shelves: n > 0 ? { ...rest, [id]: n } : rest };
};
/** Guarda na estante tudo o que há desse item na bolsa e no baú. */
export function toShelf(g, id) {
  const n = stockOf(g, id);
  if (!n || !shelfOf(id)) return { g, ok: false };
  return { g: withShelf(spendItem(g, id, n), id, shelfCount(g, id) + n), ok: true };
}
/** Pega da estante para a bolsa. */
export function fromShelf(g, id, n = shelfCount(g, id)) {
  const take = Math.min(n, shelfCount(g, id));
  if (take <= 0) return { g, ok: false };
  const r = addItem(g, id, take);
  return r.ok ? { g: withShelf(r.g, id, shelfCount(g, id) - take), ok: true } : { g, ok: false, msg: "Inventário cheio" };
}
/** Bolsa + estante + baú: o que o caldeirão pode usar. */
export const brewStock = (g, id) => stockOf(g, id) + shelfCount(g, id);
const brewSpend = (g, id, n) => {
  const bag = Math.min(n, countItem(g, id));
  const out = bag ? removeItem(g, id, bag).g : g;
  const shelf = Math.min(n - bag, shelfCount(out, id));
  const left = shelf ? withShelf(out, id, shelfCount(out, id) - shelf) : out;
  return n > bag + shelf ? spendItem(left, id, n - bag - shelf) : left; // o resto sai do baú
};
/** Ingredientes da receita: [[item, quantos, quantos tenho], ...]. */
export const brewNeeds = (g, id) => [...Object.entries(RECIPES[id].items), ...RECIPES[id].dyes.map((d) => [`dye:${d}`, 1])].map(([item, n]) => [item, n, brewStock(g, item)]);
export const canBrew = (g, id) => brewNeeds(g, id).every(([, n, have]) => have >= n);
/** Faz uma poção: gasta a receita. `stars` 0 = deu errado e perdeu tudo. */
export function brewPotion(g, id, level = 1, rnd = Math.random) {
  if (!g.cauldron) return { g, ok: false, msg: "Você precisa de um caldeirão" };
  if (!RECIPES[id] || !canBrew(g, id)) return { g, ok: false, msg: "Faltam ingredientes para essa receita" };
  let out = g;
  brewNeeds(g, id).forEach(([item, n]) => (out = brewSpend(out, item, n)));
  const stars = rollBrew(level, rnd);
  if (!stars) return { g: out, ok: true, stars };
  const bomb = id === BOMB.id;
  const item = bomb ? BOMB_ID : potionItem(id, stars);
  const n = bomb ? stars : 1;
  out = { ...out, brewed: { ...(g.brewed || {}), [id]: Math.max(stars, (g.brewed || {})[id] || 0) } }; // para o livro de receitas
  const r = addItem(out, item, n);
  // bolsa cheia: a poção vai para a estante
  return { g: r.ok ? r.g : withShelf(out, item, shelfCount(out, item) + n), ok: true, stars, item };
}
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

/* ---------------- mina ---------------- */
/** Dia de hoje (como as missões: vira às 04:00). */
export const todayKey = (now = Date.now()) => {
  const d = gameNow(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
const hash = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  // mistura final (senão lugares vizinhos sorteiam quase o mesmo número)
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
/** Qual minério nasce no lugar `i`. `born` = de quando ele é (cada vez que volta, sorteia outro). */
export function oreTypeAt(born, i) {
  const total = ORE_IDS.reduce((a, id) => a + ORES[id].w, 0);
  let r = hash(`${born}#${i}`) * total;
  for (const id of ORE_IDS) {
    r -= ORES[id].w;
    if (r <= 0) return id;
  }
  return "pedra";
}
const brokenAt = (g, i) => (g.mine && g.mine.at && g.mine.at[i]) || 0;
/** O minério que está (ou vai nascer) no lugar `i`. */
export const oreIn = (g, i) => oreTypeAt(brokenAt(g, i) || "inicio", i);
/** Quanto falta para o minério `i` voltar (0 = está lá). */
export const oreBack = (g, i, now = Date.now()) => {
  const at = brokenAt(g, i);
  return at && at <= now ? Math.max(0, at + REGROW_MS - now) : 0;
};
/** Lugares vazios agora: os quebrados há menos de 12 horas. */
export const minedNow = (g, now = Date.now()) => Object.keys((g.mine && g.mine.at) || {}).map(Number).filter((i) => oreBack(g, i, now) > 0);
export function mineOre(g, i, now = Date.now()) {
  if (oreBack(g, i, now) > 0) return { g, ok: false };
  const type = oreIn(g, i);
  const r = addItem(g, minedItem(type), 1);
  if (!r.ok) return r;
  return { g: { ...r.g, mine: { at: { ...(g.mine && g.mine.at), [i]: now } } }, ok: true, type };
}

/* ---------------- madeireira ---------------- */
/** Fase da árvore (0 muda · 1 broto · 2 jovem · 3 adulta) ou -1 sem árvore. */
export const treeStage = (t, now = Date.now()) => {
  if (!t) return -1;
  if (t.at === 0) return 3;
  const n = Math.min(3, Math.floor((now - t.at) / STAGE_MS));
  // o toco brota sozinho: fica toco na primeira fase e depois cresce como qualquer outra
  return t.stump ? (n >= 1 ? n : -1) : Math.max(0, n);
};
/** Tipo da árvore (ou do toco) de um lugar: a que foi plantada ou, se ninguém mexeu, a do mapa. */
export const treeType = (t, fallback) => (t && (t.type || t.stump)) || fallback;
export const woodsTrees = (g, n) => (g.woods && Array.isArray(g.woods.trees) && g.woods.trees.length === n ? g.woods.trees : Array.from({ length: n }, () => ({ at: 0 })));
const ripeAgain = (at, type, now) => !at || now - at >= regrowMs(type) || at > now;
/** A árvore da madeireira está com frutas (ou flores)? */
export const hasFruit = (t, type, now = Date.now()) => Boolean(FRUIT_OF[type]) && treeStage(t, now) === 3 && ripeAgain(t.picked, type, now);
/** E a árvore do caminho? */
export const groveFull = (g, id, type, now = Date.now()) => ripeAgain(g.picked && g.picked[id], type, now);
// colher com o Num1 dá de 2 a 4 e, às vezes, uma muda dessa árvore
export const PICK_SAPLING = 0.2;
function gather(g, type, rand) {
  const fruit = FRUIT_OF[type];
  const n = 2 + Math.floor(rand() * 3);
  const r = addItem(g, fruit, n);
  if (!r.ok) return r;
  const sapling = `wood:${SAPLING_OF[type]}`;
  const extra = rand() < PICK_SAPLING ? addItem(r.g, sapling, 1) : { ok: false };
  return { g: extra.ok ? extra.g : r.g, ok: true, fruit, n, sapling: extra.ok ? sapling : null };
}
/** Colhe a árvore `i` da madeireira, sem derrubar. */
export function pickTree(g, i, n, type, now = Date.now(), rand = Math.random) {
  const trees = woodsTrees(g, n).slice();
  if (!hasFruit(trees[i], type, now)) return { g, ok: false, msg: "Ainda não nasceu de novo" };
  const r = gather(g, type, rand);
  if (!r.ok) return r;
  trees[i] = { ...trees[i], picked: now };
  return { ...r, g: { ...r.g, woods: { trees } } };
}
/** Colhe uma árvore do caminho. */
export function pickGrove(g, id, type, now = Date.now(), rand = Math.random) {
  if (!groveFull(g, id, type, now)) return { g, ok: false, msg: "Ainda não nasceu de novo" };
  const r = gather(g, type, rand);
  return r.ok ? { ...r, g: { ...r.g, picked: { ...g.picked, [id]: now } } } : r;
}
// type = tipo da árvore: com frutas ou flores, derruba também de 3 a 10 delas (colhida há pouco, só a madeira)
export function chopTree(g, i, n, rand = Math.random, type = "", now = Date.now()) {
  const trees = woodsTrees(g, n).slice();
  if (treeStage(trees[i], now) < 3) return { g, ok: false, msg: "Ainda está crescendo" };
  const wood = 3 + Math.floor(rand() * 3);
  const muda = rand() < 0.35 ? 2 : 1;
  const item = `wood:${WOOD_OF[type] || WOOD_OF.mangueira}`;
  let r = addItem(g, item, wood);
  if (!r.ok) return r;
  const sapling = `wood:${SAPLING_OF[type] || SAPLING_OF.mangueira}`;
  const r2 = addItem(r.g, sapling, muda);
  if (r2.ok) r = r2;
  const fruit = FRUIT_OF[type];
  let fruits = hasFruit(trees[i], type, now) ? 3 + Math.floor(rand() * 8) : 0;
  if (fruits) {
    const r3 = addItem(r.g, fruit, fruits);
    if (r3.ok) r = r3;
    else fruits = 0;
  }
  trees[i] = TREE_NAMES[type] ? { stump: type, at: now } : null;
  return { g: { ...r.g, woods: { trees } }, ok: true, wood, item, sapling, muda: r2.ok ? muda : 0, fruit, fruits };
}
/** Troca a árvore do toco `i` (ou a que está brotando dele) pela da muda. As 12 horas continuam contando desde o corte. */
export function plantTree(g, i, n, now = Date.now(), id = null) {
  const trees = woodsTrees(g, n).slice();
  const old = trees[i];
  if (treeStage(old, now) >= (old && old.stump ? 3 : 0)) return { g, ok: false, msg: "Já tem árvore aqui" };
  const use = id || g.inv.find((s) => s && isSapling(s.id))?.id;
  if (use && old && old.stump === saplingType(use)) return { g, ok: false, msg: "Essa árvore já vai crescer de novo sozinha aqui" };
  const r = use ? removeItem(g, use, 1) : { ok: false };
  if (!r.ok) return { g, ok: false, msg: "Sem mudas: corte uma árvore adulta com o machado" };
  const type = saplingType(use) || (trees[i] && trees[i].stump);
  const at = old && old.stump ? old.at : now;
  trees[i] = type ? { at, type } : { at };
  return { g: { ...r.g, woods: { trees } }, ok: true, sapling: use };
}

/* ---------------- tickets do Videogame ---------------- */
export const TICKETS_PER_COIN = 10;
export const addTickets = (g, n) => ({ ...g, tickets: Math.max(0, (g.tickets || 0) + Math.floor(+n || 0)) });
// troca tickets por moedas com o Alberto (10 tickets = 1 moeda)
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
// a horta vista de fora tem 3 lugares por canteiro (a gigante ocupa 2): mostra as plantas
// que existem, em ordem; se não couberem, as gigantes primeiro e uma amostra das outras
export const OUT_SLOTS = 3;
export function outsideTiles(tiles, level = 1) {
  const per = BED_COLS * BED_ROWS;
  // do lado de fora são sempre 2 canteiros: eles dividem as plantas de todos os de dentro
  return [0, 1].map((side) => {
    const list = tiles.filter((t, k) => t && k < bedsAt(level) * per && Math.floor(k / per) % 2 === side && (!isBig(t) || t.big === k));
    const big = list.filter(isBig).slice(0, 1);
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
  const big = rand() < BIG_CHANCE + gardener.giant;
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
  if (countItem(g, seedId) <= 0) return { g, ok: false, msg: `Sem sementes de ${CROPS[g.seed].name.toLowerCase()}: compre na loja da vila` };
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
    return { g: { ...r.g, can: poured(g) }, ok: true, weed: crop, big: r.big };
  }
  const t = tickGarden(g, now, season);
  // uma regada molha a gigante inteira
  const next = tilesOf(t, i).reduce((a, k) => setTile(a, k, { ...a.tiles[k], wetUntil: now + WET_MS, last: now }), t);
  return { g: { ...next, can: poured(g) }, ok: true };
}
// ainda falta água aqui? (terra vazia ou planta crescendo na terra seca)
const thirsty = (b, now) => !b || (stageOf(b) < 3 && !isWet(b, now));
/** Os quadradinhos que o regador segurado molha (2 × 2, 3 × 3, 4 × 4 ou o canteiro todo): o bloco com `i` que tem mais plantas com sede.
    `ahead` = [dc, dr], para onde o personagem olha (desempata). null = ninguém com sede. */
export function thirstyBlock(g, i, ahead = [0, 0], now = Date.now()) {
  if (i < 0 || i >= TILES || g.can <= 0) return null;
  const fits = (k) => thirsty(g.tiles[k], now);
  const [w, h] = CANS[canLevel(g)].area;
  if (w === 2) return bestBlock(i, ahead, fits);
  // a área fica dentro do canteiro; empatou: a mais centrada no quadradinho, um pouco para a frente
  const base = bedOf(i) * BED_COLS * BED_ROWS;
  const [ci, ri] = [i % BED_COLS, Math.floor((i - base) / BED_COLS)];
  let best = null;
  for (let r = Math.max(0, ri - h + 1); r <= Math.min(ri, BED_ROWS - h); r++)
    for (let c = Math.max(0, ci - w + 1); c <= Math.min(ci, BED_COLS - w); c++) {
      const list = Array.from({ length: w * h }, (_, k) => base + (r + Math.floor(k / w)) * BED_COLS + c + (k % w));
      const n = list.filter(fits).length;
      const off = Math.hypot(c + (w - 1) / 2 - ci - ahead[0] * 0.6, r + (h - 1) / 2 - ri - ahead[1] * 0.6);
      if (n && (!best || n > best.n || (n === best.n && off < best.off))) best = { list, n, off };
    }
  return best && best.list;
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
/** Skill Botânico: o que acabou de nascer em `r` (no canteiro ou no pote) já começa com a parte `k` crescida. */
export function headStart(g, r, k) {
  if (!r.ok || !(k > 0)) return r;
  const grow = (b, old) => (b && b.crop && b.grown === 0 && b !== old && old?.crop !== b.crop ? { ...b, grown: CROPS[b.crop].grow * k } : b);
  const tiles = r.g.tiles.map((b, i) => grow(b, g.tiles[i]));
  const pots = (r.g.pots || []).map((q) => {
    const plant = grow(q.plant, potOf(g, q.id)?.plant);
    return plant === q.plant ? q : { ...q, plant };
  });
  return { ...r, g: { ...r.g, tiles, pots } };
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
  if (!r.ok) return { g, ok: false, msg: "Sem húmus: compre na lojinha da vila" };
  // os matos assentados já estão crescidos: ganham a estrela na hora
  const tiles = r.g.tiles.map((b, k) => (bedOf(k) === bedOf(i) ? starred(b) : b));
  return { g: { ...r.g, tiles, humus: { ...r.g.humus, [bedOf(i)]: now + HUMUS_MS } }, ok: true };
}
export const refillCan = (g) => ({ ...g, can: canMax(g) });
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
// o picado vale metade: a planta com estrela rende 2, e picar para vender dava mais que a planta inteira
const prepSell = (whole) => Math.max(1, Math.floor(whole * 0.5));
export const priceOf = (itemId) => {
  if (isStar(itemId)) return starPrice(String(itemId).split(":")[1], priceOf(plainId(itemId)));
  const [kind, cid] = String(itemId).split(":");
  if (FRUITS[itemId]) return FRUITS[itemId].sell;
  if (oreOf(itemId)) return oreOf(itemId).sell;
  if (kind === "prep") return PREPS[cid] ? prepSell((FRUITS[`food:${cid}`] || CROPS[cid]).sell) : 0;
  if (kind === "essence") return ESSENCES[cid] ? ESSENCES[cid].sell : 0;
  if (kind === "potion") return POTIONS[cid] ? potionSell(cid, starsOf(itemId)) : 0;
  if (kind === "wood") return WOODS[cid] ? WOODS[cid].sell : 0;
  if (kind === "big") return CROPS[cid] ? bigSell(cid) : 0;
  if (kind === "bicho") return BICHOS[cid] ? BICHOS[cid].sell : 0;
  return kind === "fish" ? (FISH[cid] ? FISH[cid].sell : 0) : CROPS[cid] ? CROPS[cid].sell : 0;
};
/* cada vendedor é especialista: paga o preço cheio no que é da área dele. O Seu Bartolomeu compra de tudo, mas o que não é dele sai por 20% a menos */
export const buyerOf = (id) => ({ matos: "traceiro", pocoes: "traceiro", materiais: "traceiro", minerios: "rubi", madeira: "jose" }[catOf(id)] || (isSapling(id) ? "jose" : "bartolomeu"));
export const offerOf = (id, who = buyerOf(id)) => (who === buyerOf(id) ? priceOf(id) : Math.max(1, Math.floor(priceOf(id) * 0.8)));
export function sellItem(g, itemId, n = 1, who = undefined) {
  const r = removeItem(g, itemId, n);
  if (!r.ok) return { g, ok: false, msg: "Você não tem isso para vender" };
  return { g: { ...r.g, coins: g.coins + offerOf(itemId, who) * n }, ok: true };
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
  if (!r.ok) return { g, ok: false, msg: "Acabou: compre na lojinha da vila" };
  const pot = { id: freeId(pots, now), kind, where: at.where, ...(at.scene ? { scene: at.scene } : {}), x: Math.round(at.x), y: Math.round(at.y), plant: null };
  return { g: { ...r.g, pots: [...pots, pot] }, ok: true, pot };
}
/** Guarda o vaso vazio de volta na bolsa. */
export function takePot(g, id) {
  const q = potOf(g, id);
  if (!q) return { g, ok: false };
  if (q.town) return { g, ok: false, msg: "Este vaso é da vila" };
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
    if (!r.ok) return { g, ok: false, msg: `Sem sementes de ${CROPS[g.seed].name.toLowerCase()}: compre na loja da vila` };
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
  if (potOf(g, id).town) return { g, ok: false, msg: "Os moradores já regam esta planta" };
  if (b.type && treeStage(b, now) === 3 && !FRUIT_OF[b.type]) return { g, ok: false, msg: "Esta árvore já cresceu" };
  if (b.type && b.wetUntil > now) return { g, ok: false, msg: "Esta árvore já foi regada", left: b.wetUntil - now };
  if (b.crop && stageOf(b) === 3) return { g, ok: false, msg: "Já está pronta: colha com o 1" };
  if (g.can <= 0) return { g, ok: false, msg: "Regador vazio: encha no poço (Num3 com o regador)" };
  return { g: { ...setPlant(g, id, { ...b, wetUntil: now + (b.type ? TREE_WET_MS : WET_MS), last: now }), can: poured(g) }, ok: true };
}
const WILD_HUMUS = 48; // até onde as minhocas chegam no chão
/** Húmus num mato plantado direto na terra: ele e os vizinhos ganham estrela na hora. */
function humusWild(g, q) {
  const near = new Set(g.pots.filter((x) => x.kind === WILD && x.where === q.where && x.scene === q.scene && !x.plant.rich && Math.hypot(x.x - q.x, x.y - q.y) <= WILD_HUMUS).map((x) => x.id));
  if (!near.size) return { g, ok: false, msg: "Os matos daqui já têm estrela" };
  const r = removeItem(g, HUMUS_ID, 1);
  if (!r.ok) return { g, ok: false, msg: "Sem húmus: compre na lojinha da vila" };
  return { g: { ...r.g, pots: r.g.pots.map((x) => (near.has(x.id) ? { ...x, plant: starred(x.plant) } : x)) }, ok: true, wild: near.size };
}
/** Solta um pote de húmus no vaso: 12 horas crescendo 2x mais rápido, e a colheita sai com estrela. */
export function humusPot(g, id, now = Date.now()) {
  const q = potOf(g, id);
  if (!q) return { g, ok: false };
  if (q.kind === WILD) return humusWild(g, q);
  if (q.humus > now) return { g, ok: false, msg: "Este vaso já tem minhocas", left: q.humus - now };
  const r = removeItem(g, HUMUS_ID, 1);
  if (!r.ok) return { g, ok: false, msg: "Sem húmus: compre na lojinha da vila" };
  return { g: { ...r.g, pots: r.g.pots.map((x) => (x.id === id ? { ...x, humus: now + HUMUS_MS, plant: x.plant && { ...starred(x.plant), last: now } } : x)) }, ok: true };
}
/** Quanto falta para a árvore do vaso crescer ou carregar de novo (0 = nada a esperar). */
export function potTreeIn(q, now = Date.now(), raining = false) {
  const b = q.plant;
  const adult = treeStage(b, now) === 3;
  if (adult && (!FRUIT_OF[b.type] || hasFruit(b, b.type, now))) return 0;
  let need = adult ? regrowMs(b.type) - (now - b.picked) : REGROW_MS - (now - b.at);
  const [wet, until] = [raining || q.town ? Infinity : b.wetUntil || 0, q.humus || 0];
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
/** A árvore da casa: quantas mangas e flores tem e quanto falta para a próxima de cada (0 = cheia). */
export function homeTime(g, now = Date.now()) {
  const apples = appleCount(g);
  const back = Object.values(g.blooms || {}).map((at) => at + regrowMs("ipe") - now).filter((ms) => ms > 0);
  return { apples, appleIn: apples >= APPLE_MAX ? 0 : Math.max(1, (g.appleAt || now) + APPLE_MS - now), blooms: bloomCount(g, now), bloomIn: back.length ? Math.min(...back) : 0 };
}
const noStar = ({ rich: _rich, ...b }) => b;
/** Colhe a planta pronta ou as frutas (e flores) da árvore, com as mesmas regras da horta e da madeireira. */
export function harvestPot(g, id, now = Date.now(), rand = Math.random) {
  const b = potOf(g, id)?.plant;
  if (!b) return { g, ok: false };
  if (b.crop) {
    const r = harvestAt({ ...g, tiles: [b] }, 0, rand);
    return r.ok ? { ...r, g: setPlant({ ...r.g, tiles: g.tiles }, id, null) } : { g, ok: false, msg: r.msg };
  }
  const r = pickTree({ ...g, woods: { trees: [b] } }, 0, 1, b.type, now, rand);
  if (!r.ok) return { g, ok: false, msg: r.msg };
  const f = b.rich ? starFruits(r.g, r.fruit, r.n, rand) : { g: r.g };
  return { ...r, ...f, g: setPlant({ ...f.g, woods: g.woods }, id, { ...noStar(r.g.woods.trees[0]), last: now }) };
}
/** Tira o que está no vaso: a árvore adulta vira madeira; o que ainda cresce volta para a bolsa. */
export function clearPot(g, id, now = Date.now(), rand = Math.random) {
  const b = potOf(g, id)?.plant;
  if (!b) return { g, ok: false, msg: "O vaso está vazio" };
  if (b.crop && stageOf(b) === 3) return harvestPot(g, id, now, rand);
  if (b.type && treeStage(b, now) === 3) {
    const r = chopTree({ ...g, woods: { trees: [b] } }, 0, 1, rand, b.type, now);
    if (!r.ok) return { g, ok: false, msg: r.msg };
    const f = b.rich && r.fruits ? starFruits(r.g, r.fruit, r.fruits, rand) : { g: r.g, fruit: r.fruit, n: r.fruits };
    return { ...r, fruit: f.fruit, fruits: f.n, g: setPlant({ ...f.g, woods: g.woods }, id, null) };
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
export const hasWhistle = (g) => countItem(g, WHISTLE_ID) > 0 || ((g.chest || {})[WHISTLE_ID] || 0) > 0;
/** O Jabu dá o apito: com a bolsa cheia, ele vai para o baú. */
export function giveWhistle(g) {
  if (hasWhistle(g)) return { g, ok: false };
  const r = addItem(g, WHISTLE_ID, 1);
  return r.ok ? r : { g: { ...g, chest: { ...(g.chest || {}), [WHISTLE_ID]: 1 } }, ok: true };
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
  if (!countItem(g, BASKET_ID)) return { g, ok: false, msg: "Sem cesto: compre na lojinha da vila" };
  const r = removeItem(g, DUNG_ID, n);
  if (!r.ok) return { g, ok: false, msg: "Cesto vazio: compre adubo de esterco na lojinha" };
  return { g: { ...r.g, dung: (g.dung || 0) + n * BASKET_FILL }, ok: true, n: n * BASKET_FILL };
}
/** A planta ou árvore deste lugar ainda está crescendo? at = { tile } · { tree, of } (madeireira) · { pot } */
export function growing(g, at, now = Date.now()) {
  const b = at.pot ? potOf(g, at.pot)?.plant : at.of ? woodsTrees(g, at.of)[at.tree] : g.tiles[at.tile];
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
  if (at.of) return { g: { ...g, woods: { ...g.woods, trees: woodsTrees(g, at.of).map((t, i) => (i === at.tree ? adult(t) : t)) } }, ok: true, n: 1 };
  const list = tilesOf(g, at.tile);
  // com as minhocas no canteiro, a estrela continua valendo
  const rich = humusUntil(g, at.tile) > now ? { rich: true } : {};
  return { g: list.reduce((a, k) => setTile(a, k, { ...full(a.tiles[k]), ...rich }), g), ok: true, n: list.length };
}
/** Um adubo de esterco inteiro numa planta ou muda. */
export function dungAt(g, at, now = Date.now()) {
  if (!countItem(g, DUNG_ID)) return { g, ok: false, msg: "Sem adubo de esterco: compre na lojinha da vila" };
  const r = growNow(g, at, now);
  return r.ok ? { ...r, g: removeItem(r.g, DUNG_ID, 1).g } : r;
}
/** O cesto derrama numa planta ou muda: ela cresce uma fase e gasta 1 por quadradinho. */
export function spillAt(g, at, now = Date.now()) {
  if (!(g.dung > 0) || !countItem(g, BASKET_ID)) return { g, ok: false, msg: "Cesto vazio" };
  const r = growNow(g, at, now, true);
  return r.ok ? { ...r, g: { ...r.g, dung: Math.max(0, g.dung - BASKET_USE * r.n) } } : r;
}
