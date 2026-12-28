/* =========================================================
   RODA DA REDE (o joguinho da pesca) — só as regras, sem desenho.
   O peixe dá voltas em torno da boia. Puxar na hora em que ele
   cruza a rede traz o peixe uma volta para dentro; no meio da rede
   (dourado) vale por duas. Puxar fora da rede arrebenta um fio.
   Ângulos em radianos, tempo em segundos.
========================================================= */
import { pickBicho } from "./bichos.js";

export const INTRO = 0.8; // "Fisgou!": aqui o aperto que fisgou ainda não conta
export const REST = 0.3; // respiro entre um puxão e outro
export const ENDING = 1.5;
const TAU = Math.PI * 2;

/**
 * Jeito de cada peixe. pulls = puxões · speed = rad/s · net = metade da largura da rede ·
 * turn = vira de lado ao ser puxado · move = a rede muda de lugar · dash = dispara ou volta
 * de repente · dive = mergulha (só as bolhas aparecem) · slip = o erro também solta uma volta.
 */
export const FISH_RULES = {
  lambari: { pulls: 3, speed: 1.6, net: 0.44, time: 28 },
  neon: { pulls: 3, speed: 1.8, net: 0.42, time: 28 },
  tilapia: { pulls: 3, speed: 2, net: 0.4, time: 28, turn: true },
  bagre: { pulls: 3, speed: 2.1, net: 0.39, time: 28, turn: true },
  traira: { pulls: 4, speed: 2.1, net: 0.38, time: 30, turn: true },
  carpa: { pulls: 4, speed: 2.3, net: 0.36, time: 30, turn: true, move: true },
  piranha: { pulls: 4, speed: 2.4, net: 0.355, time: 30, turn: true, move: true },
  acara: { pulls: 4, speed: 2.45, net: 0.345, time: 30, turn: true, move: true },
  tucunare: { pulls: 5, speed: 2.5, net: 0.34, time: 34, turn: true, move: true },
  truta: { pulls: 5, speed: 2.6, net: 0.33, time: 34, turn: true, move: true, dash: true },
  dourado: { pulls: 5, speed: 2.65, net: 0.325, time: 34, turn: true, move: true, dash: true },
  pintado: { pulls: 6, speed: 2.65, net: 0.32, time: 38, turn: true, move: true, dash: true },
  poraque: { pulls: 6, speed: 2.7, net: 0.315, time: 40, turn: true, move: true, dash: true, dive: true },
  lua: { pulls: 6, speed: 2.8, net: 0.31, time: 40, turn: true, move: true, dash: true, dive: true, slip: true },
  pirarucu: { pulls: 7, speed: 2.8, net: 0.31, time: 46, turn: true, move: true, dash: true, dive: true, slip: true }
};
export const LINES = 3;
export const GOLD = 0.3; // parte do meio da rede que vale dois puxões

/** Diferença entre dois ângulos, de -π a π. */
export const angleGap = (a, b) => {
  const d = (((a - b) % TAU) + TAU) % TAU;
  return d > Math.PI ? d - TAU : d;
};

/* ---------- quem anda no fundo: caranguejo, siri e mariscos ---------- */
export const CLING = 0.4; // dentro da rede na hora do puxão, este é o tanto de vezes que ele fica preso
const WALK = { caranguejo: 0.55, siri: 0.7 }; // rad/s
const CREEP = 0.07; // os mariscos quase não saem do lugar
function newWalkers(rand) {
  const groups = ["casca", ...(rand() < 0.35 ? ["casca"] : []), "marisco", ...(rand() < 0.5 ? ["marisco"] : [])];
  const from = rand() * TAU;
  return groups.map((group, i) => {
    const id = pickBicho(group, rand);
    return { id, a: from + (i / groups.length) * TAU + rand() * 0.6, r: 27 + rand() * 20, v: WALK[id] || CREEP, dir: rand() < 0.5 ? 1 : -1, turn: 1 + rand() * 3, state: "", at: 0 };
  });
}
function stepWalkers(G, d) {
  G.walkers.forEach((c) => {
    if (c.state) return;
    c.a += c.dir * c.v * d;
    if (G.t > c.turn) {
      c.turn = G.t + 1.2 + G.rand() * 2.6;
      if (G.rand() < 0.5) c.dir *= -1;
    }
  });
}
/** A rede subiu: quem estava nela fica preso ou escapa (uma chance só para cada bicho). */
function sweep(G, at) {
  G.walkers.forEach((c) => {
    if (c.state || Math.abs(angleGap(c.a, at)) > G.rules.net) return;
    c.state = G.rand() < CLING ? "got" : "away";
    c.at = G.t;
  });
}
/** Os bichos presos na rede (vão para a mochila junto com o peixe). */
export const haulOf = (G) => G.walkers.filter((c) => c.state === "got").map((c) => c.id);

export function newFishGame(fish, rand = Math.random) {
  const rules = FISH_RULES[fish.id] || FISH_RULES.lambari;
  const net = rand() * TAU;
  const dir = rand() < 0.5 ? 1 : -1;
  const G = {
    fish, rules, rand, dir, net,
    netFrom: net,
    netAt: -9, // quando a rede começou a mudar de lugar
    a: net - dir * (2.6 + rand()), // começa longe da rede
    phase: "intro", // intro · play · win · lose
    t: 0,
    phaseAt: 0,
    left: rules.time,
    pulls: 0,
    lines: LINES,
    restUntil: 0,
    warnAt: 0, // aviso antes de disparar/voltar
    dashUntil: 0,
    nextTrick: INTRO + 2 + rand() * 1.5,
    diveUntil: 0,
    nextDive: INTRO + 3 + rand() * 2,
    event: null, // último acontecimento, para o som e o desenho
    walkers: []
  };
  G.walkers = newWalkers(rand);
  return G;
}
const speedOf = (G) => G.rules.speed * (1 + G.pulls * 0.05) * (G.t < G.dashUntil ? 1.65 : 1);
const happen = (G, type) => (G.event = { type, t: G.t, a: G.a });
const go = (G, phase) => {
  G.phase = phase;
  G.phaseAt = G.t;
};
/** Mergulhado? (só as bolhas aparecem) */
export const isDeep = (G) => G.phase === "play" && G.t < G.diveUntil;

/** Anda o jogo `dt` segundos, em passos pequenos: igual em aparelho rápido ou lento. */
export function stepFishGame(G, dt) {
  for (let left = Math.min(dt, 0.25); left > 1e-6; ) {
    const d = Math.min(left, 1 / 120);
    left -= d;
    G.t += d;
    if (G.phase === "intro" || G.phase === "play") stepWalkers(G, d);
    if (G.phase === "intro") {
      G.a += G.dir * G.rules.speed * 0.5 * d;
      if (G.t >= INTRO) go(G, "play");
      continue;
    }
    if (G.phase !== "play") continue;
    G.a += G.dir * speedOf(G) * d;
    G.left -= d;
    if (G.left <= 0) {
      G.left = 0;
      happen(G, "tired");
      go(G, "lose");
      continue;
    }
    if (G.rules.dash) {
      if (!G.warnAt && G.t > G.nextTrick) {
        G.warnAt = G.t;
        happen(G, "warn");
      } else if (G.warnAt && G.t > G.warnAt + 0.45) {
        // perto da rede ele não dá meia-volta: seria impossível de prever
        const near = Math.abs(angleGap(G.a, G.net)) < 1.1;
        if (!near && G.rand() < 0.5) G.dir *= -1;
        else G.dashUntil = G.t + 0.7;
        G.warnAt = 0;
        G.nextTrick = G.t + 2 + G.rand() * 2;
        happen(G, "dash");
      }
    }
    if (G.rules.dive && G.t > G.nextDive) {
      G.diveUntil = G.t + 1.2;
      G.nextDive = G.t + 3.4 + G.rand() * 1.8;
      happen(G, "dive");
    }
  }
}

/** Puxou a linha. `late` = segundos desde o último passo (o aperto cai entre dois quadros). */
export function pullLine(G, late = 0) {
  if (G.phase !== "play" || G.t < G.restUntil) return null;
  const gap = Math.abs(angleGap(G.a + G.dir * speedOf(G) * Math.min(late, 0.05), G.net));
  G.restUntil = G.t + REST;
  if (gap > G.rules.net) {
    G.lines -= 1;
    if (G.rules.slip && G.pulls > 0) G.pulls -= 1;
    happen(G, "miss");
    if (G.lines <= 0) go(G, "lose");
    return "miss";
  }
  const perfect = gap <= G.rules.net * GOLD;
  G.pulls = Math.min(G.rules.pulls, G.pulls + (perfect ? 2 : 1));
  G.warnAt = 0;
  G.dashUntil = 0;
  sweep(G, G.net);
  happen(G, perfect ? "perfect" : "pull");
  if (G.pulls >= G.rules.pulls) {
    go(G, "win");
    return perfect ? "perfect" : "pull";
  }
  if (G.rules.turn) G.dir *= -1;
  if (G.rules.move) {
    // a rede reaparece à frente do peixe, com tempo para reagir
    G.netFrom = G.net;
    G.net = G.a + G.dir * (1.9 + G.rand() * 2.4);
    G.netAt = G.t;
  }
  return perfect ? "perfect" : "pull";
}
