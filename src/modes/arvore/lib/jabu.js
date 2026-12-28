/* =========================================================
   JABU, O LOBO-DA-NUVEM (só as regras, sem tela)
   O amigo gigante da mata. Fica deitado numa clareira; quando o
   personagem chega perto ele levanta e abana o rabo. Dá para
   subir na sela: no chão ele anda devagar (é grande e pesado) e
   no ar passa por cima das árvores. O apito de nuvem chama ele.
   Come jabuticaba: abana o rabo mais depressa e solta corações.
   deitado → levantando → abanando → deitando
   abanando ↔ andando · decolando → voando → pousando → abanando
========================================================= */
import { MAP_H, MAP_W, canStand, openAt } from "./hunt.js";

export const NEAR = 135; // daqui ele percebe o personagem e levanta
export const RIDE = 100; // daqui dá para subir na sela
const FAR = 300; // longe disso ele volta a deitar
const AWAY = 5; // segundos esperando antes de deitar
const WALK = 60;
const FLY = 205;
const HURRY = 340; // quando vem pelo apito
export const HIGH = 84; // altura do voo
export const TIME = { levantando: 14 / 12, deitando: 14 / 12, decolando: 12 / 14, pousando: 12 / 14 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
/** Distância no chão (o mapa é visto meio de cima: para cima e para baixo vale mais). */
export const apart = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.3);

/** Cabe o corpo dele aqui? */
export const roomFor = (M, x, y) => openAt(M, x, y) > 26 && canStand(M, x, y) && openAt(M, x - 52, y) > 0 && openAt(M, x + 52, y) > 0;
/** O lugar livre mais perto de (x, y), a pelo menos `min` de lá. */
export function spotNear(M, x, y, min = 0) {
  for (let r = min; r < 1600; r += 16) {
    const n = r ? Math.max(8, Math.round(r / 12)) : 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const X = x + Math.cos(a) * r;
      const Y = y + (Math.sin(a) * r) / 1.3;
      if (X > 130 && X < MAP_W - 130 && Y > 240 && Y < MAP_H - 40 && roomFor(M, X, Y)) return { x: X, y: Y };
    }
  }
  return { x: M.start.x, y: M.start.y };
}

/** Ele espera deitado na primeira clareira depois da entrada. */
export function newJabu(M) {
  const c = M.main[1];
  return { ...spotNear(M, c.x, c.y), face: c.x > M.start.x ? -1 : 1, st: "deitado", t: 0, clock: 0, alt: 0, vx: 0, vy: 0, away: 0, go: null, joy: 0, rider: false, ev: [] };
}
export const inAir = (J) => J.alt > 0 || J.st === "voando";
const standing = (J) => J.st === "abanando" || J.st === "andando";
export const canRide = (J, p) => !J.rider && standing(J) && !J.go && apart(J, p) < RIDE;

const set = (J, st) => {
  J.st = st;
  J.t = 0;
};
/** Sobe na sela. */
export function ride(J, p) {
  if (!canRide(J, p)) return false;
  J.rider = true;
  J.away = 0;
  return true;
}
/** Come uma jabuticaba (só de perto, em pé e com a boca livre). */
export function feed(J, p) {
  if (!canRide(J, p) || J.joy > 2.6) return false;
  J.joy = 4;
  J.away = 0;
  return true;
}
/** Desce da sela: o personagem fica num lugar livre do lado dele. Voando não dá. */
export function leave(J, p, M) {
  if (!J.rider || !standing(J)) return false;
  J.rider = false;
  const f = J.face;
  const spot = [[f * 40, 16], [-f * 40, 16], [f * 90, 6], [-f * 90, 6], [0, 24], [0, -20]].map(([a, b]) => ({ x: J.x + a, y: J.y + b })).find((q) => canStand(M, q.x, q.y));
  Object.assign(p, spot || { x: J.x, y: J.y });
  return true;
}
/** Levanta voo ou pousa (no lugar livre mais perto). */
export function fly(J, M) {
  if (!J.rider) return false;
  if (standing(J)) set(J, "decolando");
  else if (J.st === "voando") J.go = spotNear(M, J.x, J.y);
  else return false;
  return true;
}
/** O apito: ele vem para perto do personagem. */
export function call(J, p, M) {
  if (J.rider) return false;
  J.away = 0;
  if (apart(J, p) < RIDE && !inAir(J)) {
    if (J.st === "deitado") set(J, "levantando");
    return true;
  }
  J.go = spotNear(M, p.x, p.y, 72);
  if (J.st === "deitado") set(J, "levantando");
  return true;
}

function step(J, M, dx, dy) {
  const ok = (x, y) => openAt(M, x, y) > 18 && canStand(M, x, y);
  const go = [[dx, dy], [dx, 0], [0, dy]].find(([a, b]) => (a || b) && ok(J.x + a, J.y + b));
  if (!go) return false;
  J.x += go[0];
  J.y += go[1];
  return true;
}
const turn = (J, x) => {
  if (Math.abs(x) > 0.1) J.face = x > 0 ? 1 : -1;
};

/** Um instante. `inp` = para onde o personagem quer ir (só vale montado). */
export function stepJabu(J, p, inp, dt, M) {
  J.t += dt;
  J.clock += J.joy > 0 && J.st === "abanando" ? dt * 1.7 : dt;
  J.joy = Math.max(0, J.joy - dt);
  const far = apart(J, p);
  const len = Math.min(1, Math.hypot(inp.x, inp.y));
  const push = J.rider && len > 0.05;
  switch (J.st) {
    case "deitado":
      if (J.go || far < NEAR) set(J, "levantando");
      break;
    case "levantando":
      if (J.t < TIME.levantando) break;
      set(J, "abanando");
      if (far < FAR) J.ev.push("oi");
      break;
    case "deitando":
      if (J.t >= TIME.deitando) set(J, "deitado");
      break;
    case "abanando":
      if (push) set(J, "andando");
      else if (J.go) {
        // longe ou com mata no meio: vem voando
        if (apart(J, J.go) > 150) set(J, "decolando");
        else set(J, "andando");
      } else if (!J.rider) {
        if (Math.abs(p.x - J.x) > 30) J.face = p.x > J.x ? 1 : -1;
        J.away = far > FAR ? J.away + dt : 0;
        if (J.away > AWAY) {
          J.away = 0;
          set(J, "deitando");
        }
      }
      break;
    case "andando": {
      if (J.rider) {
        if (!push) {
          set(J, "abanando");
          break;
        }
        turn(J, inp.x);
        step(J, M, (inp.x / Math.max(1, Math.hypot(inp.x, inp.y))) * WALK * dt, (inp.y / Math.max(1, Math.hypot(inp.x, inp.y))) * WALK * 0.85 * dt);
        break;
      }
      const g = J.go;
      const d = g ? Math.hypot(g.x - J.x, g.y - J.y) : 0;
      if (d > 220) set(J, "decolando"); // o personagem apitou de novo, de longe
      else if (d < 3 || !step(J, M, ((g.x - J.x) / d) * WALK * 1.3 * dt, ((g.y - J.y) / d) * WALK * 1.3 * dt)) {
        J.go = null;
        set(J, "abanando");
      } else turn(J, (g.x - J.x) / d);
      break;
    }
    case "decolando":
      J.alt = HIGH * smooth(clamp(J.t / TIME.decolando, 0, 1));
      if (J.t >= TIME.decolando) set(J, "voando");
      break;
    case "voando": {
      J.alt = HIGH;
      let tx = 0;
      let ty = 0;
      const g = J.go;
      if (g) {
        const d = Math.hypot(g.x - J.x, g.y - J.y);
        if (d < 9) {
          Object.assign(J, { x: g.x, y: g.y, vx: 0, vy: 0, go: null });
          set(J, "pousando");
          break;
        }
        const v = Math.min(J.rider ? FLY : HURRY, 30 + d * 1.6);
        tx = ((g.x - J.x) / d) * v;
        ty = ((g.y - J.y) / d) * v;
      } else if (push) {
        tx = inp.x * FLY * (inp.y ? 0.78 : 1);
        ty = inp.y * FLY * 0.8 * (inp.x ? 0.78 : 1);
      }
      // pesado: demora para ganhar e para perder velocidade
      const k = 1 - Math.exp(-dt * (g ? 5 : 2.4));
      J.vx += (tx - J.vx) * k;
      J.vy += (ty - J.vy) * k;
      J.x = clamp(J.x + J.vx * dt, 130, MAP_W - 130);
      J.y = clamp(J.y + J.vy * dt, 240, MAP_H - 40);
      if (Math.abs(tx) > 12) turn(J, tx);
      break;
    }
    case "pousando":
      J.alt = HIGH * (1 - smooth(clamp(J.t / TIME.pousando, 0, 1)));
      if (J.t < TIME.pousando) break;
      J.alt = 0;
      set(J, "abanando");
      J.ev.push("pousou");
      break;
    default:
  }
  if (J.rider) Object.assign(p, { x: J.x, y: J.y, face: J.face, moving: false, dir: push ? { x: inp.x / Math.hypot(inp.x, inp.y), y: inp.y / Math.hypot(inp.x, inp.y) } : p.dir });
}
