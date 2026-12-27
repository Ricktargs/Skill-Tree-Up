// =========================================================
// PASSEIO DOS MORADORES DA VILA
// Cada um tem o seu cantinho (x0 a x1 no andar dele). De vez em
// quando vai visitar outro andar pelos mesmos caminhos da pessoa
// (escada, cipó, corda, cesto, teleférico e pontes) e depois volta.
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
  if (s.ride) return onLink(n, s, dt);
  if (s.wait > 0) {
    s.wait -= dt;
    return;
  }
  s.next -= dt;
  if (!s.trip.length && s.next <= 0 && !n.stay) {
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
