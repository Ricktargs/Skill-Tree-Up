/* =========================================================
   NOITE VISTA DE CIMA
   Escurece a camada da frente com a MESMA conta do fundo (assim
   a planta não muda de brilho quando o personagem passa por ela)
   e solta uns vagalumes na horta.
========================================================= */
import { isBig } from "../lib/garden.js";
import { FT, farmLayout, tileOfIndex } from "./farmWorld.js";
import { NIGHT, addLight, buffer, shine } from "./lamps.js";


// clarão de um vagalume: luz que sai do meio e vai sumindo, pronta para somar na noite
const REACH = 46;
let halo = null;
function haloSprite() {
  if (halo) return halo;
  halo = document.createElement("canvas");
  halo.width = halo.height = REACH * 2;
  const g = halo.getContext("2d");
  const grad = g.createRadialGradient(REACH, REACH, 0, REACH, REACH, REACH);
  [[0, 1], [0.25, 0.72], [0.5, 0.36], [0.75, 0.11], [1, 0]].forEach(([k, a]) => grad.addColorStop(k, `rgba(176, 160, 44, ${a})`));
  g.fillStyle = grad;
  g.fillRect(0, 0, REACH * 2, REACH * 2);
  return halo;
}
// a luz da horta: clara por igual, some aos poucos até chegar nas árvores
const FADE = 56;
let yardLight = null;
function yardSprite(w, h) {
  if (yardLight && yardLight.w === w && yardLight.h === h) return yardLight.c;
  const c = document.createElement("canvas");
  c.width = w + FADE * 2;
  c.height = h + FADE * 2;
  const g = c.getContext("2d");
  // só a sombra do retângulo: é ela que tem a borda macia
  g.shadowColor = "rgb(98, 84, 26)";
  g.shadowBlur = FADE;
  g.shadowOffsetX = c.width * 2;
  g.fillRect(FADE - c.width * 2, FADE, w, h);
  yardLight = { w, h, c };
  return c;
}
/** Escurece o fundo (g) e a frente (gf) com o mesmo mapa de luz; `flies` (vagalumes) e `lamps` (lampiões) = [{ x, y, glow }] clareiam em volta; `yard` = { x, y, w, h } fica todo claro. */
export function nightFall(g, gf, w, h, flies = [], lamps = [], yard = null) {
  const map = buffer("map", w, h);
  const m = map.getContext("2d");
  m.globalCompositeOperation = "source-over";
  m.globalAlpha = 1;
  m.fillStyle = NIGHT;
  m.fillRect(0, 0, w, h);
  m.globalCompositeOperation = "lighter";
  flies.forEach((f) => {
    m.globalAlpha = f.glow;
    m.drawImage(haloSprite(), f.x - REACH, f.y - REACH);
  });
  if (yard) {
    m.globalAlpha = 1;
    m.drawImage(yardSprite(yard.w, yard.h), yard.x - FADE, yard.y - FADE);
  }
  addLight(m, lamps);
  const copy = buffer("copy", w, h);
  const c = copy.getContext("2d");
  c.globalCompositeOperation = "copy";
  c.drawImage(gf.canvas, 0, 0);
  [g, gf].forEach((layer) => {
    layer.save();
    layer.setTransform(1, 0, 0, 1, 0, 0);
    layer.globalAlpha = 1;
    layer.globalCompositeOperation = "multiply";
    layer.drawImage(map, 0, 0);
    if (layer === gf) {
      // devolve a transparência: só sobra onde já havia desenho
      layer.globalCompositeOperation = "destination-in";
      layer.drawImage(copy, 0, 0);
    }
    layer.restore();
  });
  shine(g, lamps);
}

// número "sorteado" sempre igual para o mesmo par (0 a 1)
const roll = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const LIFE = 7; // cada vagalume aparece, passeia e some em 7 s; depois sorteia outro lugar
const LOOSE = 5; // soltos pela horta
const ONE_IN = 7; // planta normal: 1 em cada 7 tem um vagalume por vez

// x, y, w, h = área onde ele nasce; chance = de aparecer nesta volta
function firefly(out, id, x, y, w, h, t, chance = 1) {
  const clock = t / LIFE + roll(id, 1);
  const turn = Math.floor(clock);
  if (roll(id, turn + 2) > chance) return;
  const k = clock - turn;
  const glow = Math.sin(k * Math.PI) * (0.65 + 0.35 * Math.sin(t * 3 + id));
  if (glow < 0.08) return;
  out.push({
    x: Math.round(x + roll(id, turn + 50) * w + Math.sin(t * 0.9 + id) * 7),
    y: Math.round(y + roll(id, turn + 90) * h + Math.sin(t * 1.3 + id * 2) * 5 - k * 6),
    glow
  });
}
/** O bichinho em si, por cima da noite. */
export function drawFlies(g, flies) {
  g.save();
  flies.forEach(({ x, y, glow }) => {
    g.globalAlpha = glow * 0.3;
    g.fillStyle = "#d9f26b";
    g.fillRect(x - 1, y - 2, 4, 6);
    g.fillRect(x - 2, y - 1, 6, 4);
    g.globalAlpha = glow;
    g.fillStyle = "#f4ffb0";
    g.fillRect(x, y, 2, 2);
  });
  g.restore();
}
/** Vagalumes da horta: poucos soltos, 1 em algumas plantas e 2 em cada gigante. */
export function farmFlies(tiles, open, level, ox, top, t) {
  const { fence } = farmLayout(level);
  const fx = fence.c0 * FT + ox;
  const fy = fence.r0 * FT + top;
  const out = [];
  for (let i = 0; i < LOOSE; i++) firefly(out, 900 + i, fx, fy, (fence.c1 - fence.c0 + 1) * FT, (fence.r1 - fence.r0 + 1) * FT, t);
  tiles.forEach((tile, i) => {
    if (!tile || i >= open) return;
    const { c, r } = tileOfIndex(i);
    const x = c * FT + ox;
    const y = r * FT + top;
    if (!isBig(tile)) return firefly(out, i, x + 6, y, 20, 22, t, 1 / ONE_IN);
    if (tile.big !== i) return;
    firefly(out, i, x + 6, y + 6, 22, 44, t);
    firefly(out, i + 400, x + 34, y + 6, 22, 44, t);
  });
  return out;
}
