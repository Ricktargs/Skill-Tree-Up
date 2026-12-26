/* =========================================================
   MAPA DA VILA NA ÁRVORE GIGANTE
   Onde ficam os andares, as pontes e os caminhos (escada em
   espiral, cipó, escada de corda, elevador de cesto e teleférico).
   Tudo em múltiplos de 4 (o tamanho do bloco de colisão).
========================================================= */
import { BOT, GROUND, TILE, VH } from "./pixelWorld.js";

export const VILLAGE_W = 1520;
export const VPAD = 920; // a árvore é bem mais alta que a tela
export const VB = VH + BOT;
export const VILLAGE_BOUNDS = [40, VILLAGE_W - 40];
export const GRID_VILLAGE = { cols: VILLAGE_W / TILE, rows: (VPAD + VB) / TILE, oy: VPAD };
export const TRUNK_X = 720;
export const FORGE_X = 1130; // ferraria do José (no chão)

export const DECKS = [
  { id: "a1", x0: 104, x1: 512, y: 68 },
  { id: "b1", x0: 584, x1: 856, y: 60, trunk: true },
  { id: "a2", x0: 928, x1: 1304, y: 36 },
  { id: "bl", x0: 104, x1: 480, y: -92 },
  { id: "b2", x0: 592, x1: 848, y: -84, trunk: true },
  { id: "br", x0: 944, x1: 1256, y: -120 },
  { id: "cl", x0: 344, x1: 520, y: -248 },
  { id: "c3", x0: 600, x1: 840, y: -244, trunk: true },
  { id: "cr", x0: 920, x1: 1212, y: -276 },
  { id: "nl", x0: 104, x1: 300, y: -336 },
  { id: "d", x0: 576, x1: 864, y: -420, trunk: true },
  { id: "e", x0: 640, x1: 800, y: -560, trunk: true }
];
const deck = (id) => DECKS.find((d) => d.id === id);
// pontes de corda (dá para andar nelas)
const link = (a, b) => ({ x0: deck(a).x1, y0: deck(a).y, x1: deck(b).x0, y1: deck(b).y });
export const BRIDGES = [link("a1", "b1"), link("b1", "a2"), link("b2", "br"), link("cl", "c3"), link("c3", "cr")];
export function bridgeY(B, x) {
  const t = (x - B.x0) / (B.x1 - B.x0);
  return B.y0 + (B.y1 - B.y0) * t + Math.sin(t * Math.PI) * 7;
}

// caminhos: `pts` do começo (embaixo) ao fim. Nos de cabo, `cable` são os dois pontos do cabo
const flight = (a, b, y0, y1) => ({ kind: "stairs", pts: [[a, y0], [b, y1]], up: "Subir a escada", down: "Descer a escada" });
export const RIDES = [
  { id: "s1", ...flight(604, 820, GROUND, 60) },
  { id: "s2", ...flight(616, 820, 60, -84) },
  { id: "s3", ...flight(620, 816, -84, -244) },
  { id: "s4", ...flight(624, 816, -244, -420) },
  { id: "rope1", kind: "rope", pts: [[330, GROUND], [330, 68]], up: "Subir a escada de corda", down: "Descer a escada de corda" },
  { id: "vine", kind: "vine", pts: [[280, 68], [280, -92]], up: "Escalar o cipó", down: "Descer pelo cipó" },
  { id: "rope2", kind: "rope", pts: [[376, -92], [376, -248]], up: "Subir a escada de corda", down: "Descer a escada de corda" },
  { id: "vine2", kind: "vine", pts: [[980, 36], [980, -120]], up: "Escalar o cipó", down: "Descer pelo cipó" },
  { id: "top", kind: "rope", pts: [[760, -420], [760, -560]], up: "Escalar até o ninho", down: "Descer do ninho" },
  { id: "lift", kind: "lift", pts: [[76, GROUND], [76, -92], [120, -92]], cable: [0, 1], up: "Subir no elevador de cesto", down: "Descer no elevador de cesto" },
  { id: "tele1", kind: "zip", pts: [[1384, GROUND], [1240, -276], [1192, -276]], cable: [0, 1], up: "Subir no teleférico", down: "Descer no teleférico" },
  { id: "tele2", kind: "zip", pts: [[312 - 24, -336], [328, -336], [548, -420], [596, -420]], cable: [1, 2], up: "Ir de teleférico até a árvore", down: "Ir de teleférico até o mirante" }
];
export const RIDE_SPEED = { stairs: 120, rope: 78, vine: 70, lift: 90, zip: 105 };
export const ZIP_DOWN = 185; // descendo pendurado nos ganchos vai mais rápido
export const SAG = 10; // barriga do cabo do teleférico

/** Posição no caminho: `d` pixels andados a partir do começo. */
export function rideAt(ride, d) {
  let left = d;
  for (let i = 0; i < ride.pts.length - 1; i++) {
    const [ax, ay] = ride.pts[i];
    const [bx, by] = ride.pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (left <= len || i === ride.pts.length - 2) {
      const t = Math.max(0, Math.min(1, left / len));
      const onCable = Boolean(ride.cable && ride.cable[0] === i);
      const sag = onCable && ride.kind === "zip" ? Math.sin(t * Math.PI) * SAG : 0;
      return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t + sag, onCable, t };
    }
    left -= len;
  }
  return null;
}
export const rideLength = (ride) => ride.pts.slice(1).reduce((a, [x, y], i) => a + Math.hypot(x - ride.pts[i][0], y - ride.pts[i][1]), 0);
/** Quanto do cabo já passou (0 a 1), com `d` pixels andados. */
export function cableK(ride, d) {
  const before = rideLength({ pts: ride.pts.slice(0, ride.cable[0] + 1) });
  const len = rideLength({ pts: ride.pts.slice(ride.cable[0], ride.cable[1] + 1) });
  return Math.max(0, Math.min(1, (d - before) / len));
}

export const RIDE_SPOTS = RIDES.flatMap((R) => {
  const a = R.pts[0];
  const b = R.pts[R.pts.length - 1];
  return [
    { id: `ride:${R.id}:a`, where: "village", x: a[0], y: a[1], w: 22, label: R.up, act: "ride", ride: R, end: 0 },
    { id: `ride:${R.id}:b`, where: "village", x: b[0], y: b[1], w: 22, label: R.down, act: "rideDown", ride: R, end: 1 }
  ];
});

export function villageSolid() {
  const G = GRID_VILLAGE;
  const grid = new Uint8Array(G.cols * G.rows);
  const row = (y) => Math.floor((y + G.oy) / TILE);
  for (let r = row(GROUND); r < G.rows; r++) for (let c = 0; c < G.cols; c++) grid[r * G.cols + c] = 1;
  DECKS.forEach((D) => {
    for (let r = row(D.y); r < row(D.y + 8); r++) for (let c = D.x0 / TILE; c < D.x1 / TILE; c++) grid[r * G.cols + c] = 1;
  });
  BRIDGES.forEach((B) => {
    for (let c = B.x0 / TILE; c < B.x1 / TILE; c++) grid[row(Math.round(bridgeY(B, (c + 0.5) * TILE) / TILE) * TILE) * G.cols + c] = 1;
  });
  return grid;
}
