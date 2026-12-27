// =========================================================
// PASSEIO DOS MORADORES DA VILA
// Cada um tem o seu cantinho (x0 a x1 no andar dele). De vez em
// quando vai visitar outro andar pelos mesmos caminhos da pessoa
// (escada, cipó, corda, cesto, teleférico e pontes) e depois volta.
// As fadas (`flies`) não usam os caminhos: metade do tempo passeiam
// num andar e a outra metade voam pela vila inteira.
// =========================================================
import { GROUND } from "./pixelWorld.js";
import { BRIDGES, DECKS, RIDES, RIDE_SPEED, VILLAGE_BOUNDS, bridgeY, rideAt, rideLength } from "./villageLayout.js";

const FLOORS = [{ id: "chao", x0: VILLAGE_BOUNDS[0], x1: VILLAGE_BOUNDS[1], y: GROUND }, ...DECKS];
const floorAt = (x, y) => FLOORS.find((f) => f.y === y && x >= f.x0 - 1 && x <= f.x1 + 1);
// ligações entre os andares: { ride | bridge, a: [andar, x], b: [andar, x] }
const LINKS = [
  ...RIDES.map((ride) => ({ ride, ends: [ride.pts[0], ride.pts[ride.pts.length - 1]] })),
  ...BRIDGES.map((bridge) => ({ bridge, ends: [[bridge.x0, bridge.y0], [bridge.x1, bridge.y1]] }))
].map((k) => ({ ...k, a: [floorAt(...k.ends[0]).id, k.ends[0][0]], b: [floorAt(...k.ends[1]).id, k.ends[1][0]] }));
const floorOf = (id) => FLOORS.find((f) => f.id === id);

/** Caminho mais curto entre dois andares: [{ link, back }]. */
export function pathTo(from, to) {
  const seen = new Map([[from, []]]);
  const list = [from];
  while (list.length) {
    const at = list.shift();
    if (at === to) return seen.get(at);
    LINKS.forEach((link) => {
      const back = link.b[0] === at;
      if (!back && link.a[0] !== at) return;
      const next = back ? link.a[0] : link.b[0];
      if (seen.has(next)) return;
      seen.set(next, [...seen.get(at), { link, back }]);
      list.push(next);
    });
  }
  return null;
}

const outing = (rand) => 12 + rand() * 26; // segundos até o próximo passeio
export function startNpc(n, i, rand = Math.random) {
  const y = n.y ?? GROUND;
  const x = n.x0 + ((n.x1 - n.x0) * ((i * 37) % 10)) / 10;
  const home = floorAt(x, y).id;
  return { x, y, dir: i % 2 ? 1 : -1, wait: 0, moving: false, pose: null, home, floor: home, trip: [], ride: null, next: 4 + i * 5 + rand() * 12 };
}
/** Até onde ele passeia no andar em que está. */
export function rangeOf(n, s) {
  if (s.floor === s.home) return [n.x0, n.x1];
  const f = floorOf(s.floor);
  return [Math.max(f.x0 + 24, 90), Math.min(f.x1 - 24, VILLAGE_BOUNDS[1] - 60)];
}
/** Anda um pouco. `busy(ride)` = tem alguém naquele cesto ou teleférico? Muda `s` e deixa em s.pose o jeito do corpo. */
export function stepNpc(n, s, dt, busy = () => false, rand = Math.random) {
  s.moving = false;
  s.pose = null;
  if (n.flies) {
    if (s.air) return fly(s, dt, rand);
    s.walkLeft = (s.walkLeft ?? 6 + rand() * 14) - dt;
    if (s.walkLeft <= 0) return takeOff(s, rand);
  }
  if (s.ride) return onLink(n, s, dt);
  if (s.wait > 0) {
    s.wait -= dt;
    return;
  }
  s.next -= dt;
  if (!s.trip.length && s.next <= 0 && !n.stay && !n.flies) {
    // fora de casa: volta; em casa: escolhe um andar a até 3 caminhos dali
    const near = FLOORS.filter((f) => f.id !== s.floor && pathTo(s.floor, f.id)?.length <= 3);
    const to = s.floor !== s.home && rand() < 0.6 ? s.home : near[Math.floor(rand() * near.length)].id;
    s.trip = pathTo(s.floor, to);
    s.next = outing(rand);
  }
  if (s.trip.length) {
    const { link, back } = s.trip[0];
    const x = (back ? link.b : link.a)[1];
    const step = Math.max(34, n.speed * 1.6) * dt;
    if (Math.abs(x - s.x) > step) {
      s.dir = Math.sign(x - s.x);
      s.x += s.dir * step;
      s.moving = true;
      s.pose = "walk";
      return;
    }
    if (link.ride && link.ride.cable && busy(link.ride)) {
      s.wait = 0.8;
      return;
    }
    s.x = x;
    s.trip = s.trip.slice(1);
    const len = link.ride ? rideLength(link.ride) : link.bridge.x1 - link.bridge.x0;
    s.ride = { ...link, len, d: back ? len : 0, dir: back ? -1 : 1, to: (back ? link.a : link.b)[0] };
    return;
  }
  const [x0, x1] = rangeOf(n, s);
  // chegou de um caminho pela beirada: entra no andar antes de passear
  if (s.x < x0 || s.x > x1) s.dir = s.x < x0 ? 1 : -1;
  const was = s.x;
  s.x += s.dir * n.speed * dt;
  s.moving = true;
  s.pose = "walk";
  if ((s.x >= x1 && was < x1 && s.dir > 0) || (s.x <= x0 && was > x0 && s.dir < 0)) {
    s.x = s.dir > 0 ? x1 : x0;
    s.dir *= -1;
    s.moving = false;
    s.pose = null;
    s.wait = 1 + rand() * 2.5;
  } else if (rand() < dt * 0.15) s.wait = 1 + rand() * 2;
}
/* ---------- voo das fadas ---------- */
const SKY = { x0: 80, x1: VILLAGE_BOUNDS[1] - 40, y0: -720, y1: GROUND - 26 };
const FLY_SPEED = 74;
const FLY_TURN = 95; // aceleração: curvas largas, sem virar de repente
function takeOff(s, rand) {
  s.air = { t: 0, left: 22 + rand() * 16, vx: 0, vy: -30, hover: 0, land: null, to: skyPoint(s, rand) };
}
// qualquer ponto da vila, a uma distância que valha o voo
function skyPoint(s, rand) {
  for (;;) {
    const q = { x: SKY.x0 + rand() * (SKY.x1 - SKY.x0), y: SKY.y0 + rand() * (SKY.y1 - SKY.y0) };
    if (Math.hypot(q.x - s.x, q.y - s.y) > 160) return q;
  }
}
function fly(s, dt, rand) {
  const A = s.air;
  A.t += dt;
  if (A.t >= A.left && !A.land) {
    // hora de pousar: escolhe um lugar em qualquer andar
    const f = FLOORS[Math.floor(rand() * FLOORS.length)];
    const x0 = Math.max(f.x0 + 30, 90);
    A.land = f.id;
    A.hover = 0;
    A.to = { x: x0 + rand() * (Math.min(f.x1 - 30, VILLAGE_BOUNDS[1] - 60) - x0), y: f.y };
  }
  const dx = A.to.x - s.x;
  const dy = A.to.y - s.y;
  const d = Math.hypot(dx, dy);
  A.hover -= dt;
  const v = A.hover > 0 ? 0 : Math.min(FLY_SPEED, 10 + d * 1.1); // freia ao chegar
  const wantX = d ? (dx / d) * v : 0;
  const wantY = (d ? (dy / d) * v : 0) + (A.land ? 0 : Math.sin(A.t * 2.4) * 7); // sobe e desce de leve
  const turn = FLY_TURN * dt;
  A.vx += Math.max(-turn, Math.min(turn, wantX - A.vx));
  A.vy += Math.max(-turn, Math.min(turn, wantY - A.vy));
  s.x = Math.max(SKY.x0 - 30, Math.min(SKY.x1 + 30, s.x + A.vx * dt));
  s.y = Math.min(GROUND, s.y + A.vy * dt);
  s.moving = Math.abs(A.vx) > 8;
  if (s.moving) s.dir = Math.sign(A.vx);
  s.pose = s.moving ? "walk" : null;
  if (d > 5 || A.hover > 0) return;
  if (!A.land) {
    // parou no ar para olhar a vila (nem sempre) e já escolhe outro lugar
    if (rand() < 0.6) A.hover = 1.2 + rand() * 2.6;
    A.to = skyPoint(s, rand);
    return;
  }
  s.floor = A.land;
  s.x = A.to.x;
  s.y = A.to.y;
  s.walkLeft = A.t; // passeia pelo mesmo tempo que voou
  s.air = null;
  s.wait = 0.6;
  s.moving = false;
  s.pose = null;
}
function onLink(n, s, dt) {
  const R = s.ride;
  const speed = R.bridge ? Math.max(34, n.speed * 1.6) : RIDE_SPEED[R.ride.kind] * 0.6;
  R.d = Math.max(0, Math.min(R.len, R.d + R.dir * speed * dt));
  const was = s.x;
  if (R.bridge) {
    s.x = R.bridge.x0 + R.d;
    s.y = bridgeY(R.bridge, s.x);
    s.pose = "walk";
  } else {
    const at = rideAt(R.ride, R.d);
    s.x = at.x;
    s.y = at.y;
    s.pose = R.ride.cable ? (at.onCable ? (R.ride.kind === "zip" ? "zip" : null) : "walk") : R.ride.kind === "stairs" ? "walk" : "climb";
  }
  s.moving = true;
  if (Math.abs(s.x - was) > 0.01) s.dir = Math.sign(s.x - was);
  if (R.dir > 0 ? R.d < R.len : R.d > 0) return;
  s.floor = R.to;
  s.y = floorOf(s.floor).y;
  s.ride = null;
  s.pose = null;
  s.wait = 0.2;
}
