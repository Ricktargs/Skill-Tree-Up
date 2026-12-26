/* =========================================================
   HORTA, INVENTÁRIO E MOEDAS DO SANTUÁRIO
   - Canteiros de 4 × 6: 2 no nível 1, 6 no nível 2 e 12 no nível 3.
   - 5 plantas: cenoura, batata-doce, trigo, arroz e tomate.
   - A planta cresce sempre, mesmo com o app fechado: na terra
     molhada (rega ou chuva) no tempo normal, na seca na metade.
   - Inventário de 20 espaços: a arma do personagem fica no 1º;
     colheitas e sementes empilham nos outros.
   - Moedas: vende a colheita e compra sementes na loja da vila.
========================================================= */
import { loadJSON, saveJSON } from "./storage";
import { rainIntervals } from "./weather.js";
import { gameNow } from '../../../shared/gameDay.js';

const KEY = "eu-sou-arvore-canteiro";
export const BED_COLS = 4;
export const BED_ROWS = 6;
// quantos canteiros cada nível abre (os novos entram no fim: os de antes não mudam de lugar)
const BEDS_AT = [2, 6, 12];
export const BED_COUNT = BEDS_AT[BEDS_AT.length - 1];
// níveis da horta, da mina e da madeireira: preço de cada um em moedas
export const PLACE_IDS = ["farm", "mine", "woods"];
export const PLACE_COST = [0, 500, 3000];
export const MAX_PLACE_LEVEL = PLACE_COST.length;
const cleanLevel = (n) => Math.max(1, Math.min(MAX_PLACE_LEVEL, Math.floor(+n) || 1));
export const bedsAt = (level) => BEDS_AT[cleanLevel(level) - 1];
export const placeLevel = (g, place) => cleanLevel(g.levels && g.levels[place]);
export const setPlaceLevel = (g, place, level) => (PLACE_IDS.includes(place) ? { ...g, levels: { ...g.levels, [place]: cleanLevel(level) } } : g);
export const nextPlaceCost = (g, place) => PLACE_COST[placeLevel(g, place)] ?? null; // null = já está no máximo
export function upgradePlace(g, place) {
  const cost = nextPlaceCost(g, place);
  if (!PLACE_IDS.includes(place) || cost === null) return { g, ok: false, msg: "Já está no nível máximo" };
  if (g.coins < cost) return { g, ok: false, msg: "Moedas insuficientes" };
  const level = placeLevel(g, place) + 1;
  return { g: { ...setPlaceLevel(g, place, level), coins: g.coins - cost }, ok: true, level };
}
export const TILES = BED_COLS * BED_ROWS * BED_COUNT;
export const CAN_MAX = 30;
// bolsa: os 10 primeiros espaços são a barra de itens (1 a 0) e os outros 20 a mochila.
// As ferramentas também são itens (tool:...): dá para mover, tirar da barra e guardar no baú.
export const HOT_SIZE = 10;
export const INV_SIZE = 30;
export const TOOL_IDS = ["weapon", "pick", "axe", "can", "rod", "seed"];
const TOOL_INFO = {
  weapon: { name: "Arma", icon: "⚔️" },
  pick: { name: "Picareta", icon: "⛏️" },
  axe: { name: "Machado", icon: "🪓" },
  can: { name: "Regador", icon: "🚿" },
  rod: { name: "Vara de pesca", icon: "🎣" },
  seed: { name: "Saco de sementes", icon: "🌱" }
};
const MIN = 60 * 1000;
export const WET_MS = 30 * MIN; // uma rega dura até a planta mais demorada ficar pronta
export const DRY_RATE = 0.5; // na terra seca cresce na metade da velocidade

// seed = preço da semente · sell = quanto a loja paga pela colheita
// drop = [mínimo, máximo] de itens por colheita (sem isso, 1)
export const CROPS = {
  cenoura: { id: "cenoura", name: "Cenoura", icon: "🥕", grow: 10 * MIN, seed: 8, sell: 10 },
  batata: { id: "batata", name: "Batata-doce", icon: "🍠", grow: 20 * MIN, seed: 12, sell: 16 },
  trigo: { id: "trigo", name: "Trigo", icon: "🌾", grow: 15 * MIN, seed: 10, sell: 13, drop: [2, 4] },
  arroz: { id: "arroz", name: "Arroz", icon: "🍚", grow: 25 * MIN, seed: 15, sell: 20 },
  tomate: { id: "tomate", name: "Tomate", icon: "🍅", grow: 30 * MIN, seed: 18, sell: 24 }
};
export const CROP_IDS = Object.keys(CROPS);
// planta gigante: 4 quadradinhos (2 × 2) com a mesma planta têm esta chance de virar uma só
export const BIG_CHANCE = 0.3;
export const BIG_VALUE = 10; // vale 10 × a planta normal
export const bigSell = (cropId) => CROPS[cropId].sell * BIG_VALUE;
export const isBig = (b) => Boolean(b && Number.isInteger(b.big));

// peixes do lago: quanto mais raro, mais difícil (difficulty 0..1) e mais vale
// weight = chance relativa de morder a isca
export const FISH = {
  lambari: { id: "lambari", name: "Lambari", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 4, weight: 44, difficulty: 0.3 },
  tilapia: { id: "tilapia", name: "Tilápia", icon: "🐟", rarity: "Comum", color: "#9ca3af", sell: 7, weight: 30, difficulty: 0.42 },
  carpa: { id: "carpa", name: "Carpa-dourada", icon: "🐠", rarity: "Incomum", color: "#22c55e", sell: 14, weight: 16, difficulty: 0.58 },
  truta: { id: "truta", name: "Truta-arco-íris", icon: "🐠", rarity: "Rara", color: "#3b82f6", sell: 28, weight: 8, difficulty: 0.74 },
  lua: { id: "lua", name: "Peixe-lua", icon: "🐡", rarity: "Lendário", color: "#f59e0b", sell: 75, weight: 2, difficulty: 0.9 }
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
// maçãs da copa: nasce 1 a cada 2 horas (no máximo 20 na árvore)
export const APPLE_MAX = 20;
export const APPLE_MS = 2 * 60 * MIN;
export const APPLE = { id: "maca", name: "Maçã", icon: "🍎", sell: 3 };
// o que dá para comer com o 3
export const EDIBLE = { "food:maca": "Maçã", "crop:cenoura": "Cenoura", "crop:tomate": "Tomate", "crop:batata": "Batata-doce", "crop:trigo": "Trigo", "crop:arroz": "Arroz" };
// baú da casa: guarda até 5 mil itens
export const CHEST_MAX = 5000;
const APPLES_START = 8;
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

// mina: minérios (quebram com a picareta; voltam 1 vez por dia, como as missões)
// hits = golpes para quebrar · w = chance relativa de aparecer
// pedra é a mais comum (mais que todos os minérios juntos); carvão > ferro > cobre > ouro;
// a ametista é muito rara
export const ORES = {
  pedra: { id: "pedra", name: "Pedra", icon: "🪨", sell: 1, hits: 2, w: 56, color: "#9ca3af" },
  carvao: { id: "carvao", name: "Carvão", icon: "⚫", sell: 3, hits: 3, w: 20, color: "#111827" },
  ferro: { id: "ferro", name: "Ferro", icon: "⚪", sell: 9, hits: 4, w: 12, color: "#e2e8f0" },
  cobre: { id: "cobre", name: "Cobre", icon: "🟠", sell: 6, hits: 3, w: 8, color: "#ea580c" },
  ouro: { id: "ouro", name: "Ouro", icon: "🟡", sell: 22, hits: 5, w: 3.2, color: "#facc15" },
  ametista: { id: "ametista", name: "Ametista", icon: "🟣", sell: 70, hits: 6, w: 0.8, color: "#a855f7" }
};
export const ORE_IDS = Object.keys(ORES);
// madeireira: madeira e muda (a muda vira árvore em 3 dias, em 4 fases)
export const WOODS = {
  madeira: { id: "madeira", name: "Madeira", icon: "🪵", sell: 2 },
  muda: { id: "muda", name: "Muda de árvore", icon: "🌱", sell: 5 }
};
export const TREE_HITS = 5;
// ferramentas melhoradas pelo José (ferreiro): cada nível tira 1 golpe
export const TOOL_LEVELS = [
  { name: "Básica" },
  { name: "de Cobre", coins: 400, ore: "cobre", n: 10 },
  { name: "de Ferro", coins: 1200, ore: "ferro", n: 12 },
  { name: "de Ouro", coins: 3000, ore: "ouro", n: 8 }
];
export const toolLevel = (g, tool) => Math.max(0, Math.min(TOOL_LEVELS.length - 1, (g.tools && g.tools[tool]) || 0));
export const oreHits = (g, type) => Math.max(1, (ORES[type] || ORES.pedra).hits - toolLevel(g, "pick"));
export const treeHits = (g) => Math.max(2, TREE_HITS - toolLevel(g, "axe"));
export function upgradeTool(g, tool) {
  const lv = toolLevel(g, tool);
  const next = TOOL_LEVELS[lv + 1];
  if (!next) return { g, ok: false, msg: "Já está no melhor nível" };
  if (g.coins < next.coins) return { g, ok: false, msg: "Moedas insuficientes" };
  if (countItem(g, `ore:${next.ore}`) < next.n) return { g, ok: false, msg: `Faltam minérios: ${next.n} de ${ORES[next.ore].name.toLowerCase()}` };
  const r = removeItem(g, `ore:${next.ore}`, next.n);
  return { g: { ...r.g, coins: g.coins - next.coins, tools: { ...(g.tools || {}), [tool]: lv + 1 } }, ok: true };
}
// o José paga 10% a mais pelos minérios
export const smithPrice = (oreId) => Math.max(1, Math.round((ORES[oreId] ? ORES[oreId].sell : 0) * 1.1));
export function sellToSmith(g, oreId, n = 1) {
  const r = removeItem(g, `ore:${oreId}`, n);
  if (!r.ok) return { g, ok: false, msg: "Você não tem isso" };
  return { g: { ...r.g, coins: g.coins + smithPrice(oreId) * n }, ok: true };
}
export const DAY_MS = 24 * 60 * MIN;
export const TREE_STAGES = ["Muda", "Broto", "Árvore jovem", "Árvore adulta"];

export const STAGES = ["Semente", "Broto", "Crescendo", "Pronta para colher"];

/* ---------------- itens ---------------- */
// "weapon" · "crop:<id>" · "seed:<id>"
export function itemInfo(id) {
  if (id === "weapon") return { name: "Arma", icon: "⚔️", kind: "weapon" };
  const [kind, cid] = String(id).split(":");
  if (kind === "tool" && TOOL_INFO[cid]) return { ...TOOL_INFO[cid], kind: "tool", tool: cid };
  if (kind === "fish" && FISH[cid]) return { name: FISH[cid].name, icon: FISH[cid].icon, fish: FISH[cid], kind: "fish" };
  if (id === "food:maca") return { name: APPLE.name, icon: APPLE.icon, kind: "food" };
  if (kind === "ore" && ORES[cid]) return { name: ORES[cid].name, icon: ORES[cid].icon, ore: ORES[cid], kind: "ore" };
  if (kind === "wood" && WOODS[cid]) return { name: WOODS[cid].name, icon: WOODS[cid].icon, kind: cid === "muda" ? "sapling" : "wood" };
  const c = CROPS[cid];
  if (kind === "big" && c) return { name: `${c.name} gigante`, icon: c.icon, crop: c, kind: "big" };
  if (!c) return { name: id, icon: "❔", kind: "other" };
  if (kind === "seed") return { name: `Semente de ${c.name.toLowerCase()}`, icon: "🌱", crop: c, kind: "seed" };
  return { name: c.name, icon: c.icon, crop: c, kind: "crop" };
}
export const countItem = (g, id) => g.inv.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0);

const validItem = (id) => {
  const [kind, cid] = String(id).split(":");
  return (kind === "tool" && TOOL_INFO[cid]) || id === "food:maca" || (kind === "ore" && ORES[cid]) || (kind === "wood" && WOODS[cid]) || (kind === "fish" && FISH[cid]) || ((kind === "crop" || kind === "seed" || kind === "big") && CROPS[cid]);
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
    // primeiro na mochila; se ela estiver cheia, na barra
    let empty = inv.findIndex((s, i) => i >= HOT_SIZE && !s);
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
const cleanTile = (b) => (b && CROPS[b.crop] ? { crop: b.crop, grown: +b.grown || 0, wetUntil: +b.wetUntil || 0, last: +b.last || Date.now(), ...(b.tried ? { tried: true } : {}), ...(isBig(b) ? { big: b.big } : {}) } : null);
const starterInv = () => {
  const inv = Array.from({ length: INV_SIZE }, () => null);
  TOOL_IDS.forEach((t, i) => (inv[i] = { id: `tool:${t}`, n: 1 }));
  inv[HOT_SIZE] = { id: "seed:cenoura", n: 6 };
  inv[HOT_SIZE + 1] = { id: "seed:trigo", n: 4 };
  return inv;
};
const empty = () => ({ tiles: Array.from({ length: TILES }, () => null), inv: starterInv(), coins: 30, can: CAN_MAX, seed: "cenoura", orbs: {}, ring: null, apples: seedApples(), applesSeeded: true, appleAt: Date.now(), chest: {}, mine: { day: "", mined: [] }, woods: { trees: null }, tools: { pick: 0, axe: 0 }, levels: { farm: 1, mine: 1, woods: 1 }, tickets: 0, inv2: true });

export function loadGarden() {
  const v = loadJSON(KEY, null);
  if (!v) return empty();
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
  out.can = Number.isFinite(+v.can) ? Math.max(0, Math.min(CAN_MAX, +v.can)) : CAN_MAX;
  out.seed = CROPS[v.seed] ? v.seed : "cenoura";
  out.coins = Number.isFinite(+v.coins) ? Math.max(0, Math.floor(+v.coins)) : 30;
  if (Array.isArray(v.inv)) {
    const clean = (s) => (s && s.id && validItem(s.id) && s.n > 0 ? { id: s.id, n: String(s.id).startsWith("tool:") ? 1 : Math.floor(s.n) } : null);
    if (v.inv2) out.inv = Array.from({ length: INV_SIZE }, (_, i) => clean(v.inv[i]));
    else {
      // versão antiga (20 espaços, ferramentas fixas na barra): 1-6 = ferramentas,
      // 7-0 = os 4 primeiros espaços de antes, o resto vai para a mochila
      const old = Array.from({ length: 20 }, (_, i) => clean(v.inv[i]));
      out.inv = [...TOOL_IDS.map((t) => ({ id: `tool:${t}`, n: 1 })), ...old.slice(0, 4), ...old.slice(4), ...Array.from({ length: 4 }, () => null)].slice(0, INV_SIZE);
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
  // primeira vez com maçãs: a árvore já começa com algumas
  if (!v.applesSeeded) {
    const start = seedApples();
    out.apples = out.apples.map((x, i) => x || start[i]);
  }
  out.applesSeeded = true;
  out.mine = v.mine && typeof v.mine === "object" ? { day: String(v.mine.day || ""), mined: Array.isArray(v.mine.mined) ? v.mine.mined.filter(Number.isInteger) : [] } : { day: "", mined: [] };
  out.tools = { pick: Math.max(0, Math.min(3, Math.floor(+(v.tools && v.tools.pick) || 0))), axe: Math.max(0, Math.min(3, Math.floor(+(v.tools && v.tools.axe) || 0))) };
  out.woods = { trees: v.woods && Array.isArray(v.woods.trees) ? v.woods.trees.map((t) => (t && Number.isFinite(+t.at) ? { at: +t.at } : null)) : null };
  out.levels = Object.fromEntries(PLACE_IDS.map((id) => [id, placeLevel(v, id)]));
  out.chest = {};
  if (v.chest && typeof v.chest === "object") {
    Object.entries(v.chest).forEach(([id, n]) => {
      if (validItem(id) && n > 0) out.chest[id] = Math.floor(n);
    });
  }
  out.fishLog = v.fishLog && typeof v.fishLog === "object" ? v.fishLog : {};
  out.inv2 = true;
  // nenhuma ferramenta some: se não está na bolsa nem no baú, volta para a bolsa
  TOOL_IDS.forEach((t) => {
    const id = `tool:${t}`;
    if (out.inv.some((s) => s && s.id === id) || (out.chest && out.chest[id] > 0)) return;
    const k = out.inv.findIndex((s) => !s);
    if (k >= 0) out.inv[k] = { id, n: 1 };
  });
  // tickets do Videogame (o Alberto, o Anfíbio, troca por moedas)
  out.tickets = Number.isFinite(+v.tickets) ? Math.max(0, Math.floor(+v.tickets)) : 0;
  // ⚡ energia dos jogos (ganha sendo produtivo) e recompensas já dadas
  out.rewarded = v.rewarded && typeof v.rewarded === "object" ? v.rewarded : {};
  return out;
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
// quanto a planta cresceu entre "last" e agora
function growth(b, now, rains) {
  const wet = wetTime(b, now, rains);
  return wet + Math.max(0, now - b.last - wet) * DRY_RATE;
}
export function tickGarden(g, now = Date.now(), season = "verao") {
  let changed = false;
  const oldest = g.tiles.reduce((m, b) => (b ? Math.min(m, b.last) : m), now);
  const rains = rainIntervals(oldest, now, season);
  const tiles = g.tiles.map((b) => {
    if (!b) return b;
    const grown = Math.min(CROPS[b.crop].grow, b.grown + growth(b, now, rains));
    if (grown === b.grown && b.last === now) return b;
    changed = true;
    return { ...b, grown, last: now };
  });
  return tickApples(changed ? { ...g, tiles } : g, now);
}

/* ---------------- maçãs ---------------- */
// passa o tempo: a cada 2 horas nasce uma maçã num lugar vazio da copa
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
export const appleCount = (g) => (g.apples || []).filter(Boolean).length;
export function pickApple(g, i) {
  if (!g.apples || !g.apples[i]) return { g, ok: false };
  const r = addItem(g, "food:maca", 1);
  if (!r.ok) return r;
  const apples = g.apples.slice();
  const wasFull = apples.every(Boolean);
  apples[i] = false;
  return { g: { ...r.g, apples, appleAt: wasFull ? Date.now() : g.appleAt }, ok: true };
}
export function eatItem(g, id) {
  if (!EDIBLE[id]) return { g, ok: false, msg: "Isso não dá para comer" };
  const r = removeItem(g, id, 1);
  if (!r.ok) return { g, ok: false, msg: "Acabou" };
  return { g: r.g, ok: true };
}
/* ---------------- baú da casa ---------------- */
export const chestTotal = (g) => Object.values(g.chest || {}).reduce((a, n) => a + n, 0);
/** Guarda o monte do espaço `slot` do inventário (ou `n` dele) no baú. */
export function toChest(g, slot, n) {
  const s = g.inv[slot];
  if (!s) return { g, ok: false };
  const room = CHEST_MAX - chestTotal(g);
  if (room <= 0) return { g, ok: false, msg: "O baú está cheio (5000 itens)" };
  const take = Math.min(n || s.n, s.n, room);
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
/** Qual minério nasce no lugar i hoje. */
export function oreTypeAt(day, i) {
  const total = ORE_IDS.reduce((a, id) => a + ORES[id].w, 0);
  let r = hash(`${day}#${i}`) * total;
  for (const id of ORE_IDS) {
    r -= ORES[id].w;
    if (r <= 0) return id;
  }
  return "pedra";
}
/** Minérios de hoje: lista de tipos (null = já quebrado hoje). */
export function minedToday(g, now = Date.now()) {
  const day = todayKey(now);
  return g.mine && g.mine.day === day ? g.mine.mined : [];
}
export function mineOre(g, i, now = Date.now()) {
  const day = todayKey(now);
  const mined = minedToday(g, now);
  if (mined.includes(i)) return { g, ok: false };
  const type = oreTypeAt(day, i);
  const r = addItem(g, `ore:${type}`, 1);
  if (!r.ok) return r;
  return { g: { ...r.g, mine: { day, mined: [...mined, i] } }, ok: true, type };
}

/* ---------------- madeireira ---------------- */
/** Fase da árvore (0 muda · 1 broto · 2 jovem · 3 adulta) ou -1 sem árvore. */
export const treeStage = (t, now = Date.now()) => (!t ? -1 : t.at === 0 ? 3 : Math.max(0, Math.min(3, Math.floor((now - t.at) / DAY_MS))));
export const woodsTrees = (g, n) => (g.woods && Array.isArray(g.woods.trees) && g.woods.trees.length === n ? g.woods.trees : Array.from({ length: n }, () => ({ at: 0 })));
export function chopTree(g, i, n, rand = Math.random) {
  const trees = woodsTrees(g, n).slice();
  if (treeStage(trees[i]) < 3) return { g, ok: false, msg: "Ainda está crescendo" };
  const wood = 3 + Math.floor(rand() * 3);
  const muda = rand() < 0.35 ? 2 : 1;
  let r = addItem(g, "wood:madeira", wood);
  if (!r.ok) return r;
  const r2 = addItem(r.g, "wood:muda", muda);
  if (r2.ok) r = r2;
  trees[i] = null;
  return { g: { ...r.g, woods: { trees } }, ok: true, wood, muda: r2.ok ? muda : 0 };
}
export function plantTree(g, i, n, now = Date.now()) {
  const trees = woodsTrees(g, n).slice();
  if (trees[i]) return { g, ok: false, msg: "Já tem árvore aqui" };
  const r = removeItem(g, "wood:muda", 1);
  if (!r.ok) return { g, ok: false, msg: "Sem mudas: corte uma árvore adulta com o machado" };
  trees[i] = { at: now };
  return { g: { ...r.g, woods: { trees } }, ok: true };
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
  if (g.tiles[i]) return { g, ok: false, msg: "Já tem planta aqui" };
  const seedId = `seed:${g.seed}`;
  if (countItem(g, seedId) <= 0) return { g, ok: false, msg: `Sem sementes de ${CROPS[g.seed].name.toLowerCase()}: compre na loja da vila` };
  const used = removeItem(g, seedId, 1).g;
  const r = rollBig(setTile(used, i, { crop: g.seed, grown: 0, wetUntil: 0, last: Date.now() }), i, rand);
  return { g: r.g, ok: true, big: r.big, crop: g.seed };
}
export function waterAt(g, i, season) {
  if (i < 0 || i >= TILES) return { g, ok: false };
  const b = g.tiles[i];
  if (!b) return { g, ok: false, msg: "Plante algo aqui antes de regar" };
  if (stageOf(b) === 3) return { g, ok: false, msg: "Já está pronta: colha com o 1" };
  if (g.can <= 0) return { g, ok: false, msg: "Regador vazio: encha no poço (Num3 com o regador)" };
  const now = Date.now();
  const t = tickGarden(g, now, season);
  // uma regada molha a gigante inteira
  const next = tilesOf(t, i).reduce((a, k) => setTile(a, k, { ...a.tiles[k], wetUntil: now + WET_MS, last: now }), t);
  return { g: { ...next, can: g.can - 1 }, ok: true };
}
export function harvestAt(g, i, rand = Math.random) {
  const b = g.tiles[i];
  if (!b) return { g, ok: false };
  if (stageOf(b) < 3) return { g, ok: false, msg: `${CROPS[b.crop].name}: ainda crescendo` };
  if (isBig(b)) {
    const got = addItem(g, `big:${b.crop}`, 1);
    if (!got.ok) return { g, ok: false, msg: got.msg };
    return { g: tilesOf(g, i).reduce((a, k) => setTile(a, k, null), got.g), ok: true, crop: b.crop, n: 1, big: true };
  }
  const [min, max] = CROPS[b.crop].drop || [1, 1];
  const n = min + Math.floor(rand() * (max - min + 1));
  const added = addItem(g, `crop:${b.crop}`, n);
  if (!added.ok) return { g, ok: false, msg: added.msg };
  let next = setTile(added.g, i, null);
  // às vezes a planta dá uma semente de volta
  let bonus = false;
  if (rand() < 0.15) {
    const s = addItem(next, `seed:${b.crop}`, 1);
    if (s.ok) {
      next = s.g;
      bonus = true;
    }
  }
  return { g: next, ok: true, crop: b.crop, n, bonus };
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
export const priceOf = (itemId) => {
  const [kind, cid] = String(itemId).split(":");
  if (itemId === "food:maca") return APPLE.sell;
  if (kind === "ore") return ORES[cid] ? ORES[cid].sell : 0;
  if (kind === "wood") return WOODS[cid] ? WOODS[cid].sell : 0;
  if (kind === "big") return CROPS[cid] ? bigSell(cid) : 0;
  return kind === "fish" ? (FISH[cid] ? FISH[cid].sell : 0) : CROPS[cid] ? CROPS[cid].sell : 0;
};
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
