// =========================================================
// TIÃO, O MINEIRO QUE ANDA PELA MINA
// Escolhe uma parede da esquerda ou da direita, vai até ela
// desviando dos minérios e da loja, bate a picareta algumas vezes
// e parte para outra. Tudo na grade de quadradinhos da mina.
// =========================================================
import { FT } from "./trees.js";

export const WALL_HIT = "hit"; // a picareta bateu agora
const HIT_GAP = 0.85; // segundos entre as batidas
const footX = (c) => (c + 0.5) * FT;
const footY = (r) => (r + 1) * FT - 5;

/** Caminho de quadradinho em quadradinho (null se não dá para chegar). */
export function minePath(from, to, solid) {
  const key = ([c, r]) => c * 100 + r;
  const back = new Map([[key(from), null]]);
  const list = [from];
  while (list.length) {
    const at = list.shift();
    if (at[0] === to[0] && at[1] === to[1]) {
      const out = [];
      for (let q = at; q; q = back.get(key(q))) out.unshift(q);
      return out.slice(1);
    }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dc, dr]) => {
      const next = [at[0] + dc, at[1] + dr];
      if (back.has(key(next)) || solid(...next)) return;
      back.set(key(next), at);
      list.push(next);
    });
  }
  return null;
}

/** Anda um pouco. `zone` = { c0, c1, r0, r1 }; `talking` = lado para onde olha na conversa. Devolve WALL_HIT quando bate. */
export function stepMiner(s, dt, { zone, solid, talking = null, speed = 30, rand = Math.random }) {
  if (s.x === undefined) Object.assign(s, { c: 13, r: zone.r1 - 1, path: [], hits: 0, wait: 0, dir: "left", x: footX(13), y: footY(zone.r1 - 1) });
  s.moving = false;
  if (talking) {
    s.dir = talking;
    return null;
  }
  if (s.path.length) {
    const [c, r] = s.path[0];
    const dx = footX(c) - s.x;
    const dy = footY(r) - s.y;
    const step = speed * dt;
    s.moving = true;
    if (Math.abs(dx) > 0.5) s.dir = dx < 0 ? "left" : "right";
    if (Math.abs(dx) + Math.abs(dy) <= step) {
      Object.assign(s, { c, r, x: footX(c), y: footY(r), path: s.path.slice(1) });
      if (!s.path.length) {
        s.dir = s.wall;
        s.hits = 5 + Math.floor(rand() * 6);
        s.wait = 0.4;
      }
    } else if (Math.abs(dx) > 0.01) s.x += Math.sign(dx) * Math.min(step, Math.abs(dx));
    else s.y += Math.sign(dy) * Math.min(step, Math.abs(dy));
    return null;
  }
  s.wait -= dt;
  if (s.wait > 0) return null;
  if (s.hits > 0) {
    s.dir = s.wall;
    s.hits--;
    s.wait = s.hits ? HIT_GAP : 1.5 + rand() * 2;
    return WALL_HIT;
  }
  // outra parede, longe de onde está (se o caminho estiver fechado, tenta de novo daqui a pouco)
  const left = rand() < 0.5;
  const to = [left ? zone.c0 : zone.c1, zone.r0 + Math.floor(rand() * (zone.r1 - zone.r0 + 1))];
  const path = solid(...to) || Math.abs(to[0] - s.c) + Math.abs(to[1] - s.r) < 4 ? null : minePath([s.c, s.r], to, solid);
  if (path) {
    s.path = path;
    s.wall = left ? "left" : "right";
  } else s.wait = 0.2;
  return null;
}
