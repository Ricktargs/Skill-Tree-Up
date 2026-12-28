/* =========================================================
   CAÇADA NA MATA (roguelite)
   Só as regras: mapa, mobs, golpes, poderes e melhorias.
   Nada de desenho aqui — quem mostra é o HuntStage.jsx.
   O chão é um plano: (x, y) é sempre o pé de cada um.
========================================================= */
/** Combate desligado por enquanto: a mata é só para passear. `true` traz de volta mobs, golpes e acampamento. */
export const FIGHT = false;
export const MAP_W = 3600;
export const MAP_H = 2250;
const CELL = 10; // o mapa é guardado de 10 em 10 pixels
const GW = MAP_W / CELL + 1;
const GH = MAP_H / CELL + 1;
const FLAT = 1.45; // as clareiras são ovais (vistas meio de cima)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Sorteio com semente (a mesma semente dá a mesma mata). */
export function dice(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- mapa: clareiras ligadas por trilhas ---------------- */
const far = (x, y) => Math.sqrt(x * x + y * y); // bem mais rápido que Math.hypot
const segDist = (x, y, a, b) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return far(x - a.x - dx * t, (y - a.y - dy * t) * 1.2);
};
export function makeForest(seed) {
  const rnd = dice(seed);
  const start = { x: 270, y: MAP_H - 290, r: 190 };
  const lair = { x: MAP_W - 380, y: 380, r: 290 };
  const ux = lair.x - start.x;
  const uy = lair.y - start.y;
  const L = Math.hypot(ux, uy);
  const off = (t, k, r) => ({ x: clamp(start.x + ux * t - (uy / L) * k, 260, MAP_W - 260), y: clamp(start.y + uy * t + (ux / L) * k, 300, MAP_H - 270), r });
  let side = rnd() < 0.5 ? 1 : -1;
  const main = [start];
  for (const t of [0.15, 0.3, 0.46, 0.62, 0.79]) {
    main.push(off(t, side * (90 + rnd() * 130), 170 + rnd() * 50));
    side = -side;
  }
  main.push(lair);
  // cantos fora do caminho: um para cada clareira do meio
  const near = [0.16, 0.32, 0.48, 0.63, 0.8].map((t, i) => off(t, (i % 2 ? -1 : 1) * side * (400 + rnd() * 120), 140 + rnd() * 40));
  // e outros mais longe ainda, para dentro dos dois lados da mata
  const deep = [0.36, 0.5, 0.64].map((t, i) => off(t, (i % 2 ? -1 : 1) * side * (820 + rnd() * 160), 160 + rnd() * 60));
  const nooks = [...near, ...deep];
  const roads = [
    ...main.slice(1).map((b, i) => [main[i], b]),
    ...near.map((b, i) => [main[i + 1], b]),
    // o canto longe liga dois cantos perto: dá para dar a volta
    [near[0], deep[0]], [near[2], deep[0]], [near[1], deep[1]], [near[3], deep[1]], [near[2], deep[2]], [near[4], deep[2]]
  ];
  const glades = [...main, ...nooks];
  const open = new Float32Array(GW * GH);
  const trail = new Float32Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = i * CELL;
    const y = j * CELL;
    const wob = Math.sin(x * 0.05 + y * 0.02) * 7 + Math.sin(y * 0.09 - x * 0.03) * 5;
    // a trilha serpenteia em vez de ir reta
    const wx = x + Math.sin(y * 0.013 + 1) * 26 + Math.sin(y * 0.031) * 8;
    const wy = y + Math.sin(x * 0.012 + 2) * 24 + Math.sin(x * 0.029) * 8;
    let road = Infinity;
    for (const q of roads) road = Math.min(road, segDist(wx, wy, q[0], q[1]));
    let glade = -Infinity;
    for (const c of glades) glade = Math.max(glade, c.r - far(x - c.x, (y - c.y) * FLAT));
    open[j * GW + i] = Math.max(glade, 66 - road) + wob;
    trail[j * GW + i] = Math.max(17 - road, 46 - Math.hypot(x - lair.x, (y - lair.y) * 1.7)) + wob * 0.28;
  }
  return { seed, start, lair, main, nooks, roads, open, trail };
}
const sample = (F, x, y) => {
  const u = clamp(x / CELL, 0, GW - 1.001);
  const v = clamp(y / CELL, 0, GH - 1.001);
  const i = Math.floor(u);
  const j = Math.floor(v);
  const k = j * GW + i;
  const a = F[k] + (F[k + 1] - F[k]) * (u - i);
  const b = F[k + GW] + (F[k + GW + 1] - F[k + GW]) * (u - i);
  return a + (b - a) * (v - j);
};
/** Maior que zero = clareira; quanto maior, mais longe das árvores. */
export const openAt = (M, x, y) => sample(M.open, x, y);
export const trailAt = (M, x, y) => sample(M.trail, x, y);
export const canStand = (M, x, y) => openAt(M, x, y) > 14 && openAt(M, x, y + 12) > 4;
/** Quanto já entrou na mata: 0 na entrada, 1 na toca. */
export const depthOf = (M, p) => {
  const ux = M.lair.x - M.start.x;
  const uy = M.lair.y - M.start.y;
  return clamp(((p.x - M.start.x) * ux + (p.y - M.start.y) * uy) / (ux * ux + uy * uy), 0, 1);
};
export const PLACES = ["Beira da mata", "Mata fechada", "Mata velha", "Toca da Galhada"];
export const LAIR_QUIET = "Fundo da mata"; // nome da toca enquanto não há combate
export const placeOf = (M, p) => (dist(p, M.lair) < M.lair.r + 40 ? 3 : Math.min(2, Math.floor(depthOf(M, p) * 3)));

// caminho até o personagem: cada quadrado grande sabe a quantos passos está dele
const BIG = 30;
const BW = MAP_W / BIG;
const BH = MAP_H / BIG;
export function flowTo(M, p) {
  const D = new Int16Array(BW * BH).fill(-1);
  const at = (x, y) => clamp(Math.floor(y / BIG), 0, BH - 1) * BW + clamp(Math.floor(x / BIG), 0, BW - 1);
  const q = [at(p.x, p.y)];
  D[q[0]] = 0;
  for (let n = 0; n < q.length; n++) {
    const k = q[n];
    const i = k % BW;
    const j = (k - i) / BW;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = i + a;
      const y = j + b;
      if (x < 0 || y < 0 || x >= BW || y >= BH || D[y * BW + x] >= 0) continue;
      if (!canStand(M, (x + 0.5) * BIG, (y + 0.5) * BIG)) continue;
      D[y * BW + x] = D[k] + 1;
      q.push(y * BW + x);
    }
  }
  return D;
}
export function flowDir(D, p) {
  const i = clamp(Math.floor(p.x / BIG), 0, BW - 1);
  const j = clamp(Math.floor(p.y / BIG), 0, BH - 1);
  let best = null;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const x = i + a;
    const y = j + b;
    if ((!a && !b) || x < 0 || y < 0 || x >= BW || y >= BH) continue;
    const d = D[y * BW + x];
    if (d >= 0 && (!best || d + Math.hypot(a, b) * 0.1 < best.d)) best = { d: d + Math.hypot(a, b) * 0.1, x: (x + 0.5) * BIG, y: (y + 0.5) * BIG };
  }
  return best ? unit(best.x - p.x, best.y - p.y) : null;
}
const unit = (x, y) => {
  const n = Math.hypot(x, y) || 1;
  return { x: x / n, y: y / n };
};
/** Linha reta livre de árvores entre dois pontos? */
export function clearLine(M, a, b) {
  const n = Math.ceil(dist(a, b) / 18);
  for (let i = 1; i < n; i++) if (openAt(M, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n) < 8) return false;
  return true;
}

/* ---------------- essências e melhorias que ficam para sempre ---------------- */
export const HUNT_ESSENCES = {
  raiz: { id: "raiz", name: "Essência de raiz", color: "#a9d45f" },
  brasa: { id: "brasa", name: "Essência de brasa", color: "#ffc043" },
  flor: { id: "flor", name: "Essência de flor", color: "#f07af0" }
};
export const HUNT_ESSENCE_IDS = Object.keys(HUNT_ESSENCES);
export const UP_MAX = 5;
// `pay`: quais essências pede · `gives(n)`: o valor no nível n · `show`: como aparece
const pct = (v) => `+${Math.round(v * 100)}%`;
export const UPGRADES = {
  vida: { name: "Casca grossa", desc: "Mais vida na caçada", pay: { raiz: 1 }, gives: (n) => n * 15, show: (v) => `+${v}` },
  golpe: { name: "Mão pesada", desc: "O golpe de perto (1) bate mais forte", pay: { raiz: 1 }, gives: (n) => n * 0.1, show: pct },
  tiro: { name: "Pontaria de caça", desc: "O ataque da arma (2) bate mais forte", pay: { brasa: 1 }, gives: (n) => n * 0.08, show: pct },
  lamparina: { name: "Mais óleo", desc: "A lamparina dura mais", pay: { brasa: 1 }, gives: (n) => n * 15, show: (v) => `+${v}s` },
  raizes: { name: "Raiz funda", desc: "As raízes (3) voltam mais rápido e prendem por mais tempo", pay: { raiz: 0.6, flor: 0.6 }, gives: (n) => n * 0.08, show: pct },
  esquiva: { name: "Pé leve", desc: "A esquiva (4) volta mais rápido", pay: { flor: 1 }, gives: (n) => n * 0.08, show: pct },
  escudo: { name: "Escudo vivo", desc: "O escudo (5) segura mais dano", pay: { raiz: 0.6, brasa: 0.6 }, gives: (n) => n * 0.15, show: pct },
  sorte: { name: "Olho da mata", desc: "Aparecem mais poderes raros e lendários", pay: { flor: 1 }, gives: (n) => n * 0.06, show: pct }
};
export const UPGRADE_IDS = Object.keys(UPGRADES);
export const upLevel = (h, id) => clamp(Math.floor(+(h && h.up && h.up[id]) || 0), 0, UP_MAX);
const upVal = (h, id) => UPGRADES[id].gives(upLevel(h, id));
/** Preço do próximo nível: { raiz: 6 } (null = já está no máximo). */
export const upCost = (h, id) => {
  const n = upLevel(h, id);
  if (n >= UP_MAX) return null;
  return Object.fromEntries(Object.entries(UPGRADES[id].pay).map(([e, k]) => [e, Math.ceil(10 * k * 1.8 ** n)]));
};
export const emptyHunt = () => ({ ess: { raiz: 0, brasa: 0, flor: 0 }, up: {}, wins: 0, runs: 0, tier: 1, best: 0 });
const whole = (v, max = 1e9) => clamp(Math.floor(+v) || 0, 0, max);
/** Confere o que estava guardado. */
export function cleanHunt(v) {
  const o = emptyHunt();
  if (!v || typeof v !== "object") return o;
  HUNT_ESSENCE_IDS.forEach((id) => (o.ess[id] = whole(v.ess && v.ess[id])));
  UPGRADE_IDS.forEach((id) => { if (upLevel(v, id)) o.up[id] = upLevel(v, id); });
  o.wins = whole(v.wins);
  o.runs = whole(v.runs);
  o.best = whole(v.best);
  o.tier = clamp(whole(v.tier), 1, topTier(o));
  return o;
}
/** Cada vitória abre uma mata mais funda (mais difícil, com mais essências). */
export const TIER_MAX = 10;
export const topTier = (h) => Math.min(TIER_MAX, 1 + (h ? h.wins || 0 : 0));
export const setTier = (g, n) => ({ g: { ...g, hunt: { ...cleanHunt(g.hunt), tier: clamp(whole(n), 1, topTier(g.hunt)) } }, ok: true });
/** Ctrl+Z: tira o último nível comprado e devolve o que ele custou. */
export function undoUpgrade(g, id) {
  const h = cleanHunt(g.hunt);
  const n = UPGRADES[id] ? upLevel(h, id) : 0;
  if (!n) return { g, ok: false };
  const up = { ...h.up, [id]: n - 1 };
  if (n === 1) delete up[id];
  const ess = { ...h.ess };
  Object.entries(upCost({ up }, id)).forEach(([e, k]) => (ess[e] += k));
  return { g: { ...g, hunt: { ...h, up, ess } }, ok: true };
}
export function buyUpgrade(g, id) {
  const h = cleanHunt(g.hunt);
  if (!UPGRADES[id]) return { g, ok: false };
  const cost = upCost(h, id);
  if (!cost) return { g, ok: false, msg: "Já está no nível máximo" };
  if (Object.entries(cost).some(([e, n]) => h.ess[e] < n)) return { g, ok: false, msg: "Faltam essências: cace mais na mata" };
  const ess = { ...h.ess };
  Object.entries(cost).forEach(([e, n]) => (ess[e] -= n));
  return { g: { ...g, hunt: { ...h, ess, up: { ...h.up, [id]: upLevel(h, id) + 1 } } }, ok: true };
}
/** O que volta para casa: quem cai perde metade. */
export const haul = (S) => Object.fromEntries(HUNT_ESSENCE_IDS.map((id) => [id, Math.floor(S.got[id] * (S.over === "morte" ? 0.5 : 1))]));
export function bankHunt(g, S) {
  const h = cleanHunt(g.hunt);
  const got = haul(S);
  const ess = Object.fromEntries(HUNT_ESSENCE_IDS.map((id) => [id, h.ess[id] + got[id]]));
  const wins = h.wins + (S.over === "vitoria" && S.tier >= topTier(h) ? 1 : 0);
  return { g: { ...g, hunt: { ...h, ess, wins, runs: h.runs + 1, best: Math.max(h.best, S.kills) } }, ok: true };
}

/* ---------------- poderes: valem só nesta caçada ---------------- */
export const RARITY = {
  comum: { name: "Comum", color: "#8fd8ff" },
  raro: { name: "Raro", color: "#c08cf0" },
  lendario: { name: "Lendário", color: "#ffc043" }
};
export const POWERS = {
  furia: { rare: "comum", max: 5, name: "Fúria da mata", desc: "Seus ataques causam 20% mais dano" },
  pressa: { rare: "comum", max: 4, name: "Mão ligeira", desc: "Você ataca 15% mais rápido" },
  folego: { rare: "comum", max: 5, name: "Seiva forte", desc: "25 a mais de vida máxima, e já recupera" },
  passo: { rare: "comum", max: 3, name: "Passo de onça", desc: "Você anda 10% mais rápido" },
  mira: { rare: "comum", max: 4, name: "Olho de coruja", desc: "10% a mais de chance de acerto crítico" },
  ima: { rare: "comum", max: 2, name: "Chamado das essências", desc: "Puxa as essências de mais longe" },
  ponta: { rare: "raro", max: 2, name: "Ponta dupla", desc: "O ataque da arma solta mais 1 tiro" },
  partido: { rare: "raro", max: 1, name: "Tiro partido", desc: "O tiro se divide em 2 ao acertar" },
  fura: { rare: "raro", max: 2, name: "Fura-casca", desc: "O tiro atravessa mais 1 inimigo" },
  espinhos: { rare: "raro", max: 3, name: "Manto de espinhos", desc: "Quem bater em você de perto leva 20 de dano" },
  raizes: { rare: "raro", max: 2, name: "Raízes largas", desc: "As raízes pegam mais longe e causam o dobro de dano" },
  colheita: { rare: "raro", max: 3, name: "Fome da terra", desc: "Cada inimigo derrubado recupera 6 de vida" },
  oleo: { rare: "raro", max: 3, name: "Óleo de reserva", desc: "A lamparina ganha mais 30 segundos" },
  vagalumes: { rare: "lendario", max: 2, name: "Enxame amigo", desc: "3 vaga-lumes atacam junto com você" },
  rastro: { rare: "lendario", max: 1, name: "Rastro de brasa", desc: "A esquiva deixa uma explosão para trás" },
  renascer: { rare: "lendario", max: 1, name: "Broto teimoso", desc: "Ao cair, você levanta uma vez com metade da vida" }
};
export const POWER_IDS = Object.keys(POWERS);
/** 3 poderes diferentes, sem os que já chegaram no máximo. */
export function rollCards(S, n = 3) {
  const left = POWER_IDS.filter((id) => (S.pw[id] || 0) < POWERS[id].max);
  const out = [];
  while (out.length < n && left.length) {
    const r = S.rnd();
    const lend = 0.07 + S.luck * 0.4;
    const want = r < lend ? "lendario" : r < lend + 0.28 + S.luck ? "raro" : "comum";
    const pool = left.filter((id) => POWERS[id].rare === want);
    const from = pool.length ? pool : left;
    const id = from[Math.floor(S.rnd() * from.length)];
    left.splice(left.indexOf(id), 1);
    out.push(id);
  }
  return out;
}

/* ---------------- mobs ---------------- */
export const MOBS = {
  boi: { name: "Boi-Raiz", hp: 115, speed: 40, r: 24, xp: 3, ess: "raiz", drop: [2, 4] },
  corca: { name: "Dama-Corça", hp: 66, speed: 46, r: 20, xp: 3, ess: "flor", drop: [2, 4] },
  cernudo: { name: "Cernudo", hp: 85, speed: 36, r: 22, xp: 4, ess: "brasa", drop: [2, 4] },
  galhada: { name: "Galhada, a Velha", hp: 3600, speed: 58, r: 40, xp: 0, ess: "raiz", drop: [0, 0], boss: true }
};
export const LAMP = 180;
export const xpNeed = (level) => 4 + level * 3;
// tempo de espera de cada tecla, em segundos
export const COOLDOWN = { 1: 0.5, 2: 0.48, 3: 8, 4: 2.4, 5: 14, 6: 40, 7: 10 };

/**
 * Começa uma caçada. `perks` = as skills do personagem (perksOf) · `arm` = "tiro" ou "corte"
 * (espada e picareta soltam um corte curto que atravessa) · `fight: false` = só passear.
 */
export function newHunt({ perks, hunt, arm = "tiro", tier = 1, seed = 1, fight = true }) {
  const map = makeForest(seed);
  const h = cleanHunt(hunt);
  const max = Math.round(perks.life + upVal(h, "vida"));
  return {
    map, fight, tier, arm, perks, up: h, rnd: dice(seed + 77),
    luck: upVal(h, "sorte"),
    t: 0, lamp: LAMP + upVal(h, "lamparina"), lampMax: LAMP + upVal(h, "lamparina"),
    hero: { x: map.start.x, y: map.start.y, hp: max, max, dir: { x: 1, y: 0 }, face: 1, moving: false, dash: 0, safe: 0, shield: 0, shieldT: 0, hurt: 9 },
    cd: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
    mobs: [], shots: [], foes: [], zones: [], gems: [], flies: [],
    level: 1, xp: 0, picks: 0, cards: null, pw: {},
    got: { raiz: 0, brasa: 0, flor: 0 },
    kills: 0, nextId: 1, spawnAt: 2.5, flow: null, flowAt: 0,
    boss: null, target: null, over: null, endAt: 0, ev: []
  };
}
const has = (S, id) => S.pw[id] || 0;
const say = (S, type, data = {}) => S.ev.push({ type, ...data });
/** Quanto os mobs aguentam a mais: pelo tempo, pela distância e pela mata escolhida. */
export const toughness = (S, p) => (1 + (S.t / 180) * 0.6 + depthOf(S.map, p) * 0.7) * (1 + (S.tier - 1) * 0.5);
const foeDamage = (S, n) => Math.round(n * 1.4 * (1 + (S.t / 180) * 0.35) * (1 + (S.tier - 1) * 0.25));

export function addMob(S, kind, x, y) {
  const K = MOBS[kind];
  const max = Math.round(K.hp * (K.boss ? (1 + (S.tier - 1) * 0.6) : toughness(S, { x, y })));
  const m = { id: S.nextId++, kind, x, y, hp: max, max, r: K.r, face: x < S.hero.x ? 1 : -1, st: "walk", t: 0, wait: 0.6 + S.rnd() * 1.2, root: 0, hit: 9, born: 0, moving: false, boss: Boolean(K.boss) };
  S.mobs.push(m);
  return m;
}
const KINDS = [["boi", 0.42], ["corca", 0.34], ["cernudo", 0.24]];
function pickKind(S) {
  const count = (k) => S.mobs.filter((m) => m.kind === k).length;
  let r = S.rnd();
  let kind = KINDS.find(([, w]) => (r -= w) < 0)?.[0] || "boi";
  // curandeiro sozinho não tem graça, e dois de uma vez cansa
  if (kind === "cernudo" && (count("cernudo") >= 2 || !S.mobs.length || S.t < 20)) kind = "boi";
  if (kind === "corca" && count("corca") >= 3) kind = "boi";
  return kind;
}
export const crowd = (S) => Math.min(7, 2 + Math.floor(S.t / 28) + Math.floor(depthOf(S.map, S.hero) * 2));
function spawn(S) {
  for (let k = 0; k < 24; k++) {
    const a = S.rnd() * Math.PI * 2;
    const d = 300 + S.rnd() * 170;
    const x = S.hero.x + Math.cos(a) * d * 1.25;
    const y = S.hero.y + Math.sin(a) * d * 0.85;
    if (x < 60 || y < 120 || x > MAP_W - 60 || y > MAP_H - 60 || openAt(S.map, x, y) < 26) continue;
    if (Math.hypot(x - S.map.start.x, y - S.map.start.y) < 170 && S.t < 12) continue;
    return addMob(S, pickKind(S), x, y);
  }
  return null;
}

/* ---------------- dano ---------------- */
export function hurtMob(S, m, dmg, from, { push = 0, crit: can = true } = {}) {
  if (m.hp <= 0) return;
  const crit = can && S.rnd() < 0.05 + has(S, "mira") * 0.1;
  const n = Math.max(1, Math.round(dmg * (crit ? 2 : 1) * (0.92 + S.rnd() * 0.16)));
  m.hp -= n;
  m.hit = 0;
  say(S, "hit", { x: m.x, y: m.y, n, crit, kind: m.kind });
  if (push && !m.boss) {
    const u = unit(m.x - from.x, m.y - from.y);
    walk(S.map, m, u.x * push, u.y * push);
  }
  if (m.hp <= 0) dropMob(S, m);
}
function dropMob(S, m) {
  const K = MOBS[m.kind];
  S.kills++;
  say(S, "dead", { x: m.x, y: m.y, kind: m.kind, face: m.face });
  const rich = 1 + (S.tier - 1) * 0.3;
  const gem = (e, n) => { for (let i = 0; i < n; i++) S.gems.push({ e, x: m.x, y: m.y, vx: (S.rnd() - 0.5) * 190, vy: (S.rnd() - 0.5) * 120, t: 0 }); };
  if (m.boss) {
    HUNT_ESSENCE_IDS.forEach((e) => gem(e, Math.round(14 * rich)));
    S.mobs.forEach((o) => { if (o !== m && o.hp > 0) { o.hp = 0; say(S, "dead", { x: o.x, y: o.y, kind: o.kind, face: o.face }); } });
    S.foes = [];
    S.zones = [];
    S.endAt = S.t + 5; // dá tempo de juntar as essências
    S.won = true;
    return;
  }
  gem(K.ess, Math.round((K.drop[0] + S.rnd() * (K.drop[1] - K.drop[0])) * rich));
  if (has(S, "colheita")) heal(S, 6 * has(S, "colheita"));
  S.xp += K.xp;
  while (S.xp >= xpNeed(S.level)) {
    S.xp -= xpNeed(S.level);
    S.level++;
    S.picks++;
    say(S, "level");
  }
}
export function heal(S, n) {
  const p = S.hero;
  const k = Math.min(p.max - p.hp, Math.round(n));
  if (k > 0) {
    p.hp += k;
    say(S, "heal", { x: p.x, y: p.y, n: k });
  }
}
export function hurtHero(S, n, from = null, close = false) {
  const p = S.hero;
  if (p.safe > 0 || p.hp <= 0 || S.won || S.over) return false;
  let dmg = foeDamage(S, n);
  if (close && from && has(S, "espinhos")) hurtMob(S, from, 20 * has(S, "espinhos"), p, { crit: false });
  if (p.shield > 0) {
    const held = Math.min(p.shield, dmg);
    p.shield -= held;
    dmg -= held;
    say(S, "block", { x: p.x, y: p.y });
    if (p.shield <= 0) p.shieldT = 0;
    if (!dmg) return true;
  }
  p.hp -= dmg;
  p.hurt = 0;
  p.safe = 0.45;
  say(S, "hurt", { x: p.x, y: p.y, n: dmg });
  if (p.hp <= 0) {
    if (has(S, "renascer") && !S.reborn) {
      S.reborn = true;
      p.hp = Math.round(p.max / 2);
      p.safe = 2;
      say(S, "reborn", { x: p.x, y: p.y });
    } else {
      p.hp = 0;
      S.over = "morte";
    }
  }
  return true;
}

/* ---------------- andar ---------------- */
function walk(M, p, dx, dy) {
  if (canStand(M, p.x + dx, p.y + dy)) {
    p.x += dx;
    p.y += dy;
    return true;
  }
  let ok = false;
  if (canStand(M, p.x + dx, p.y)) { p.x += dx; ok = true; }
  if (canStand(M, p.x, p.y + dy)) { p.y += dy; ok = true; }
  return ok;
}
/** O inimigo mais perto que dá para acertar (é nele que o anel amarelo fica). */
export function nearest(S, p = S.hero, range = 340, not = null) {
  let best = null;
  let bd = range;
  for (const m of S.mobs) {
    if (m.hp <= 0 || m === not || (m.boss && m.st === "sleep")) continue;
    const d = dist(p, m) - m.r;
    if (d < bd && clearLine(S.map, p, m)) {
      bd = d;
      best = m;
    }
  }
  return best;
}

/* ---------------- golpes do personagem (teclas 1 a 6) ---------------- */
const power = (S) => S.perks.attack * (1 + has(S, "furia") * 0.2);
const haste = (S) => S.perks.swing * (1 + has(S, "pressa") * 0.15);
function shoot(S, a, k = 1, extra = {}) {
  const p = S.hero;
  const cut = S.arm === "corte";
  const v = (cut ? 300 : 270) * Math.min(1.6, S.perks.shot);
  S.shots.push({ x: p.x + Math.cos(a) * 12, y: p.y + Math.sin(a) * 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, t: 0, life: cut ? 0.5 : 1.25, dmg: power(S) * (cut ? 1.25 : 1) * k * (1 + upVal(S.up, "tiro")), pierce: has(S, "fura") + (cut ? 2 : 0), hit: [], cut, ...extra });
}
const aimAt = (S) => {
  const p = S.hero;
  return S.target ? Math.atan2(S.target.y - p.y, S.target.x - p.x) : Math.atan2(p.dir.y, p.dir.x);
};
function turnTo(p, a) {
  if (Math.abs(Math.cos(a)) > 0.15) p.face = Math.cos(a) > 0 ? 1 : -1;
}
/** Usa a tecla `n`. Devolve false se ainda está recarregando. */
export function castSkill(S, n, extra = 0) {
  const p = S.hero;
  if (!S.fight || S.cd[n] > 0 || S.over || S.cards || (p.dash > 0 && n !== 5)) return false;
  const a = aimAt(S);
  if (n === 1) {
    S.cd[1] = COOLDOWN[1] / haste(S);
    turnTo(p, a);
    say(S, "melee", { a });
    const c = { x: Math.cos(a), y: Math.sin(a) };
    S.mobs.forEach((m) => {
      if (m.hp <= 0) return;
      const d = dist(p, m);
      if (d > 58 + m.r || (d > m.r + 8 && ((m.x - p.x) * c.x + (m.y - p.y) * c.y) / d < 0.1)) return;
      wake(S, m);
      hurtMob(S, m, power(S) * 1.5 * (1 + upVal(S.up, "golpe")), p, { push: 14 });
    });
    // o golpe também corta os orbes que vêm voando
    S.foes = S.foes.filter((f) => !(dist(p, f) < 62) || (say(S, "pop", { x: f.x, y: f.y, kind: f.kind }), false));
  } else if (n === 2) {
    S.cd[2] = COOLDOWN[2] / haste(S);
    turnTo(p, a);
    const shots = 1 + has(S, "ponta");
    for (let i = 0; i < shots; i++) shoot(S, a + (i - (shots - 1) / 2) * 0.2, shots > 1 ? 0.8 : 1);
    say(S, "shoot", { a });
  } else if (n === 3) {
    S.cd[3] = COOLDOWN[3] * (1 - upVal(S.up, "raizes"));
    const r = 76 * (1 + has(S, "raizes") * 0.3);
    const at = S.target && dist(p, S.target) < 260 ? S.target : { x: p.x + Math.cos(a) * 80, y: p.y + Math.sin(a) * 80 };
    say(S, "roots", { x: at.x, y: at.y, r });
    S.mobs.forEach((m) => {
      if (m.hp <= 0 || Math.hypot(m.x - at.x, (m.y - at.y) * 1.6) > r + m.r) return;
      wake(S, m);
      if (!m.boss) {
        m.root = 1.8 * (1 + upVal(S.up, "raizes"));
        if (m.st !== "walk") Object.assign(m, { st: "walk", t: 0, wait: 0.8 });
      }
      hurtMob(S, m, power(S) * 1.8 * (1 + has(S, "raizes")), p);
    });
  } else if (n === 4) {
    S.cd[4] = COOLDOWN[4] * (1 - upVal(S.up, "esquiva"));
    p.dash = 0.24;
    p.safe = Math.max(p.safe, 0.38);
    say(S, "dash", { x: p.x, y: p.y });
    if (has(S, "rastro")) blast(S, p.x, p.y, 74, 2);
  } else if (n === 5) {
    S.cd[5] = COOLDOWN[5];
    p.shield = Math.round(p.max * 0.3 * (1 + upVal(S.up, "escudo")));
    p.shieldMax = p.shield;
    p.shieldT = 5;
    say(S, "shield");
  } else if (n === 6) {
    S.cd[6] = COOLDOWN[6];
    S.foes = [];
    blast(S, p.x, p.y, 190, 4);
    say(S, "orb", { x: p.x, y: p.y });
  } else if (n === 7) {
    if (p.hp >= p.max || !extra) return false;
    S.cd[7] = COOLDOWN[7];
    heal(S, p.max * extra);
  }
  return true;
}
function blast(S, x, y, r, k) {
  say(S, "blast", { x, y, r });
  S.mobs.forEach((m) => {
    if (m.hp <= 0 || Math.hypot(m.x - x, (m.y - y) * 1.4) > r + m.r) return;
    wake(S, m);
    hurtMob(S, m, power(S) * k, { x, y }, { push: 26 });
  });
}
/** Escolhe um dos poderes do nível novo. */
export function takeCard(S, i) {
  const id = S.cards && S.cards[i];
  if (!id) return false;
  S.pw[id] = (S.pw[id] || 0) + 1;
  S.cards = null;
  S.picks--;
  const p = S.hero;
  if (id === "folego") {
    p.max += 25;
    heal(S, 25);
  }
  if (id === "oleo") {
    S.lamp += 30;
    S.lampMax = Math.max(S.lampMax, S.lamp);
  }
  if (id === "vagalumes") for (let k = 0; k < 3; k++) S.flies.push({ a: k * 2.1 + S.flies.length, cd: k * 0.4 });
  p.safe = Math.max(p.safe, 0.8);
  return true;
}

/* ---------------- cabeça dos mobs ---------------- */
function wake(S, m) {
  if (m.st !== "sleep") return;
  Object.assign(m, { st: "walk", t: 0, wait: 1.4 });
  say(S, "boss");
}
const face = (m, p) => { if (Math.abs(p.x - m.x) > 6) m.face = p.x > m.x ? 1 : -1; };
function go(S, m, dir, k, dt) {
  if (m.root > 0) return (m.moving = false);
  const v = MOBS[m.kind].speed * k * dt;
  return (m.moving = walk(S.map, m, dir.x * v, dir.y * v * 0.85));
}
// vai até o personagem: reto quando dá, senão contornando pelas trilhas
function chase(S, m, k, dt) {
  const p = S.hero;
  const straight = clearLine(S.map, m, p);
  const dir = straight ? unit(p.x - m.x, p.y - m.y) : flowDir(S.flow, m);
  if (dir) go(S, m, dir, k, dt);
}
// quem ataca de longe: chega perto, recua ou anda de lado
function keepAway(S, m, near, far, dt) {
  const p = S.hero;
  const d = dist(m, p);
  if (d > far || !clearLine(S.map, m, p)) return chase(S, m, 1, dt);
  const u = unit(m.x - p.x, m.y - p.y);
  if (d < near && go(S, m, u, 0.9, dt)) return undefined;
  const s = (m.id + Math.floor(S.t / 2.6)) % 2 ? 1 : -1;
  return go(S, m, { x: -u.y * s, y: u.x * s }, 0.45, dt);
}
const start = (m, st, data) => Object.assign(m, { st, t: 0, moving: false }, data);
const rest = (m, wait) => Object.assign(m, { st: "walk", t: 0, wait });
const zone = (S, z) => S.zones.push({ t: 0, ...z });
function foe(S, f) {
  S.foes.push({ t: 0, ...f });
}
const THINK = {
  // vem para cima: machadada de perto, investida de longe
  boi(S, m, dt) {
    const p = S.hero;
    const d = dist(m, p);
    if (m.st === "walk") {
      face(m, p);
      if (m.wait <= 0 && d < 74) {
        const u = unit(p.x - m.x, p.y - m.y);
        const at = { x: m.x + u.x * 46, y: m.y + u.y * 34 };
        start(m, "chop", { at });
        zone(S, { x: at.x, y: at.y, r: 50, life: 0.75, dmg: 18, by: m, kind: "chop" });
      } else if (m.wait <= 0 && d > 130 && d < 270 && m.root <= 0 && clearLine(S.map, m, p)) {
        start(m, "aim", { go: unit(p.x - m.x, p.y - m.y), struck: false });
        say(S, "roar", { x: m.x, y: m.y });
      } else if (d > 52) chase(S, m, 1, dt);
      else m.moving = false;
    } else if (m.st === "chop" && m.t > 1.15) rest(m, 0.9);
    else if (m.st === "aim" && m.t > 0.7) start(m, "charge");
    else if (m.st === "charge") {
      const ok = walk(S.map, m, m.go.x * 270 * dt, m.go.y * 270 * dt);
      m.moving = true;
      if (!m.struck && dist(m, p) < m.r + 16) m.struck = hurtHero(S, 15, m, true);
      if (!ok || m.t > 0.85) rest(m, 1.8);
    }
  },
  // fica longe e solta orbes que seguem você
  corca(S, m, dt) {
    const p = S.hero;
    if (m.st === "walk") {
      face(m, p);
      keepAway(S, m, 130, 210, dt);
      if (m.wait <= 0 && dist(m, p) < 270 && clearLine(S.map, m, p)) start(m, "cast", { n: 0 });
    } else if (m.st === "cast") {
      face(m, p);
      const all = 2 + (S.t > 90 ? 1 : 0);
      if (m.t > 0.65 + m.n * 0.28 && m.n < all) {
        const s = m.n % 2 ? -1 : 1;
        const a = Math.atan2(p.y - m.y, p.x - m.x) + s * 0.7;
        foe(S, { kind: "orbe", x: m.x + s * 38, y: m.y - 4, vx: Math.cos(a) * 92, vy: Math.sin(a) * 92, v: 92, turn: 1.9, life: 4.2, dmg: 9, r: 9 });
        m.n++;
        say(S, "cast", { x: m.x, y: m.y });
      }
      if (m.t > 1.8) rest(m, 2.2 + S.rnd());
    }
  },
  // fica atrás: cura quem está machucado; sem ninguém para curar, joga fogo
  cernudo(S, m, dt) {
    const p = S.hero;
    if (m.st === "walk") {
      face(m, p);
      keepAway(S, m, 150, 220, dt);
      if (m.wait > 0) return;
      const hurt = S.mobs.filter((o) => o !== m && o.hp > 0 && !o.boss && o.hp < o.max * 0.8 && dist(o, m) < 280).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
      if (hurt) start(m, "mend", { on: hurt });
      else if (dist(m, p) < 280 && clearLine(S.map, m, p)) start(m, "fire", { n: 0 });
    } else if (m.st === "mend") {
      if (m.on.hp <= 0) return void rest(m, 0.8);
      face(m, m.on);
      if (m.t > 1.3) {
        const n = Math.min(m.on.max - m.on.hp, Math.round(m.on.max * 0.35));
        m.on.hp += n;
        say(S, "mend", { x: m.on.x, y: m.on.y, n });
        rest(m, 3.4);
      }
    } else if (m.st === "fire") {
      face(m, p);
      if (m.t > 0.7 + m.n * 0.25 && m.n < 2) {
        const a = Math.atan2(p.y - m.y, p.x - m.x);
        foe(S, { kind: "fogo", x: m.x + m.face * 30, y: m.y - 4, vx: Math.cos(a) * 165, vy: Math.sin(a) * 165, life: 2, dmg: 10, r: 8 });
        m.n++;
        say(S, "cast", { x: m.x, y: m.y, fire: true });
      }
      if (m.t > 1.5) rest(m, 2.4 + S.rnd());
    }
  },
  // chefe: raízes do chão, chuva de esporos e investida; na metade da vida chama ajuda
  galhada(S, m, dt) {
    const p = S.hero;
    if (m.st === "sleep") {
      if (dist(m, p) < 300) wake(S, m);
      return;
    }
    const mad = m.hp < m.max / 2;
    const quick = mad ? 0.75 : 1;
    if (m.st === "walk") {
      face(m, p);
      if (mad && !m.called) {
        m.called = true;
        [["boi", -110], ["corca", 110]].forEach(([k, dx]) => canStand(S.map, m.x + dx, m.y + 20) && addMob(S, k, m.x + dx, m.y + 20));
        say(S, "roar", { x: m.x, y: m.y });
      }
      if (dist(m, p) > 110) chase(S, m, 1, dt);
      else m.moving = false;
      if (m.wait > 0) return;
      const turn = (m.turn = ((m.turn ?? -1) + 1) % 3);
      if (turn === 0) {
        start(m, "roots");
        const n = mad ? 7 : 4;
        for (let i = 0; i < n; i++) {
          const a = S.rnd() * 6.28;
          const d = i ? 60 + S.rnd() * 110 : 0;
          zone(S, { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * 0.7, r: 42, life: 1 * quick + i * 0.12, dmg: 20, by: m, kind: "raiz" });
        }
      } else if (turn === 1) start(m, "spores", { n: 0 });
      else {
        start(m, "aim", { go: unit(p.x - m.x, p.y - m.y), struck: false });
        say(S, "roar", { x: m.x, y: m.y });
      }
    } else if (m.st === "roots" && m.t > 1.2) rest(m, 1.5 * quick);
    else if (m.st === "spores") {
      const rings = mad ? 3 : 2;
      if (m.t > 0.7 + m.n * 0.55 && m.n < rings) {
        const all = 13;
        for (let i = 0; i < all; i++) {
          const a = ((i + (m.n % 2) / 2) / all) * Math.PI * 2;
          foe(S, { kind: "esporo", x: m.x, y: m.y - 10, vx: Math.cos(a) * 98, vy: Math.sin(a) * 82, life: 3.4, dmg: 11, r: 8 });
        }
        m.n++;
        say(S, "cast", { x: m.x, y: m.y });
      }
      if (m.t > 0.9 + rings * 0.55) rest(m, 1.6 * quick);
    } else if (m.st === "aim" && m.t > 0.85 * quick) start(m, "charge");
    else if (m.st === "charge") {
      const ok = walk(S.map, m, m.go.x * 330 * dt, m.go.y * 330 * dt);
      m.moving = true;
      if (!m.struck && dist(m, p) < m.r + 18) m.struck = hurtHero(S, 22, m, true);
      if (!ok || m.t > 0.95) rest(m, 1.7 * quick);
    }
  }
};

/* ---------------- um passo do jogo ---------------- */
export const MAGNET = 72;
/** `inp` = { x, y } (para onde anda, -1 a 1) e `hold` = teclas de ataque seguradas ([1, 2]). */
export function stepHunt(S, inp, dt) {
  if (S.over) return;
  if (S.cards) return; // escolhendo o poder: tudo para
  if (S.picks > 0 && !S.won) {
    S.cards = rollCards(S);
    if (S.cards.length) return;
    S.cards = null;
    S.picks = 0;
  }
  const p = S.hero;
  const M = S.map;
  S.t += dt;
  if (S.fight && !S.won) S.lamp = Math.max(0, S.lamp - dt);
  for (const k in S.cd) S.cd[k] = Math.max(0, S.cd[k] - dt);
  p.safe = Math.max(0, p.safe - dt);
  p.hurt += dt;
  if (p.shieldT > 0 && (p.shieldT -= dt) <= 0) p.shield = 0;

  // personagem
  const len = Math.hypot(inp.x, inp.y);
  if (len > 0.05) {
    p.dir = { x: inp.x / len, y: inp.y / len };
    if (Math.abs(inp.x) > 0.1) p.face = inp.x > 0 ? 1 : -1;
  }
  p.moving = len > 0.05;
  if (p.dash > 0) {
    p.dash -= dt;
    walk(M, p, p.dir.x * 430 * dt, p.dir.y * 380 * dt);
    if (p.dash <= 0 && has(S, "rastro")) blast(S, p.x, p.y, 60, 1);
  } else if (p.moving) {
    const v = 104 * S.perks.speed * (1 + has(S, "passo") * 0.1) * Math.min(1, len) * dt;
    walk(M, p, p.dir.x * v, p.dir.y * v * 0.88);
  }
  if (!S.fight) return; // só passeio: ninguém aparece
  if (!S.flow || S.t >= S.flowAt) {
    S.flow = flowTo(M, p);
    S.flowAt = S.t + 0.45;
  }
  S.target = nearest(S);
  if (inp.hold) for (const n of inp.hold) castSkill(S, n);

  // quem aparece: some ficando longe; a chefe espera na toca
  if (!S.boss) S.boss = Object.assign(addMob(S, "galhada", M.lair.x, M.lair.y - 20), { st: "sleep", face: -1 });
  const fight = S.boss.st !== "sleep";
  S.spawnAt -= dt;
  const alive = S.mobs.filter((m) => !m.boss).length;
  if (!S.won && S.spawnAt <= 0 && !fight && alive < crowd(S)) {
    spawn(S);
    S.spawnAt = Math.max(1.6, 4 - S.t / 60);
  }
  for (const m of S.mobs) {
    m.hit += dt;
    m.born += dt;
    if (m.hp <= 0) continue;
    m.t += dt;
    m.wait -= dt;
    m.root = Math.max(0, m.root - dt);
    if (!m.boss && dist(m, p) > 850) m.hp = -1;
    if (m.born > 0.5 || m.boss) THINK[m.kind](S, m, dt);
  }
  S.mobs = S.mobs.filter((m) => m.hp > 0);
  // não ficam um dentro do outro
  for (let i = 0; i < S.mobs.length; i++) for (let j = i + 1; j < S.mobs.length; j++) {
    const a = S.mobs[i];
    const b = S.mobs[j];
    const d = dist(a, b);
    const gap = (a.r + b.r) * 1.15;
    if (d >= gap) continue;
    const u = d ? unit(b.x - a.x, b.y - a.y) : { x: 1, y: 0 };
    const k = Math.min(gap - d, 60 * dt);
    if (!b.boss) walk(M, b, u.x * k, u.y * k);
    if (!a.boss) walk(M, a, -u.x * k, -u.y * k);
  }

  // tiros do personagem
  for (const q of S.shots) {
    q.t += dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (openAt(M, q.x, q.y) < -14) {
      q.t = 99;
      say(S, "wood", { x: q.x, y: q.y });
      continue;
    }
    for (const m of S.mobs) {
      if (m.hp <= 0 || q.hit.includes(m.id) || Math.hypot(q.x - m.x, (q.y - m.y) * 1.2) > m.r + (q.cut ? 20 : 8)) continue;
      wake(S, m);
      q.hit.push(m.id);
      hurtMob(S, m, q.dmg, { x: q.x - q.vx, y: q.y - q.vy }, { push: 4 });
      if (has(S, "partido") && !q.child) [-0.6, 0.6].forEach((d) => {
        const a = q.a + d;
        const v = Math.hypot(q.vx, q.vy);
        S.shots.push({ ...q, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, t: q.life * 0.45, dmg: q.dmg * 0.5, child: true, pierce: 0, hit: [...q.hit] });
      });
      if (q.hit.length > q.pierce) {
        q.t = 99;
        break;
      }
    }
  }
  S.shots = S.shots.filter((q) => q.t < q.life);

  // vaga-lumes amigos
  S.flies.forEach((f, i) => {
    f.a += dt * 2.2;
    f.x = p.x + Math.cos(f.a + (i * Math.PI * 2) / S.flies.length) * 34;
    f.y = p.y + Math.sin(f.a + (i * Math.PI * 2) / S.flies.length) * 18;
    f.cd -= dt;
    if (f.cd > 0 || !S.target || dist(p, S.target) > 240) return;
    f.cd = 1.3;
    const a = Math.atan2(S.target.y - f.y, S.target.x - f.x);
    S.shots.push({ x: f.x, y: f.y, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, a, t: 0, life: 1.1, dmg: power(S) * 0.35, pierce: 0, hit: [], child: true, fly: true });
  });

  // tiros deles
  for (const f of S.foes) {
    f.t += dt;
    if (f.turn && f.t < f.life - 1) {
      const want = Math.atan2(p.y - f.y, p.x - f.x);
      const a = Math.atan2(f.vy, f.vx);
      const d = Math.atan2(Math.sin(want - a), Math.cos(want - a));
      const b = a + clamp(d, -f.turn * dt, f.turn * dt);
      f.vx = Math.cos(b) * f.v;
      f.vy = Math.sin(b) * f.v;
    }
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (openAt(M, f.x, f.y) < -20) f.t = 99;
    else if (Math.hypot(f.x - p.x, f.y - p.y) < f.r + 9 && p.dash <= 0) {
      if (hurtHero(S, f.dmg)) f.t = 99;
    }
  }
  S.foes = S.foes.filter((f) => f.t < f.life);

  // marcas vermelhas no chão: batem quando enchem
  for (const z of S.zones) {
    z.t += dt;
    if (z.by && (z.by.hp <= 0 || (z.kind === "chop" && z.by.st !== "chop"))) z.gone = true;
    if (z.t < z.life || z.gone || z.done) continue;
    z.done = true;
    say(S, "slam", { x: z.x, y: z.y, r: z.r, kind: z.kind });
    if (Math.hypot(p.x - z.x, (p.y - z.y) * 1.9) < z.r + 6) hurtHero(S, z.dmg, z.by, z.kind === "chop");
  }
  S.zones = S.zones.filter((z) => !z.gone && z.t < z.life + 0.5);

  // essências: espalham, param e são puxadas
  const pull = MAGNET * (1 + has(S, "ima"));
  for (const q of S.gems) {
    q.t += dt;
    const d = dist(q, p);
    if (q.t > 0.35 && (d < pull || S.won)) {
      const u = unit(p.x - q.x, p.y - q.y);
      const v = Math.min(d, (S.won ? Math.max(420, d * 2) : 250) * dt);
      q.x += u.x * v;
      q.y += u.y * v;
    } else if (q.t < 0.35) walk(M, q, q.vx * dt, q.vy * dt);
    if (q.t > 0.35 && d < 13) {
      q.t = 999;
      S.got[q.e]++;
      say(S, "gem", { e: q.e, x: p.x, y: p.y });
    }
  }
  S.gems = S.gems.filter((q) => q.t < 70);

  if (S.won && S.t >= S.endAt) S.over = "vitoria";
  else if (!S.won && S.lamp <= 0 && !S.over) S.over = "lamparina";
}
/** O que o final conta. */
export const OVER = {
  morte: { title: "Você caiu na mata", text: "Metade das essências ficou para trás." },
  lamparina: { title: "A lamparina apagou", text: "Você voltou para casa com tudo o que juntou." },
  saiu: { title: "De volta para casa", text: "Você saiu a tempo e guardou tudo o que juntou." },
  vitoria: { title: "Galhada caiu!", text: "A mata ficou quieta por esta noite.", more: "Um caminho mais fundo se abriu." }
};
