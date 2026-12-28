// Os desenhos de waterLife.js prontos em telinhas (canvas), guardados para não refazer a cada quadro.
import { FISH_ART, paintCrab, paintFish, paintFrog, paintShell, paintSiri } from "./waterLife.js";
import { BICHOS } from "../lib/bichos.js";

const canvasOf = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
// todos os quadros no mesmo tamanho e no mesmo lugar: o bicho não treme ao mexer
function sheet(arts) {
  const x0 = Math.min(...arts.map((a) => a.x0));
  const y0 = Math.min(...arts.map((a) => a.y0));
  const w = Math.max(...arts.map((a) => a.x0 + a.w)) - x0;
  const h = Math.max(...arts.map((a) => a.y0 + a.h)) - y0;
  return arts.map((a) => {
    const c = canvasOf(w, h);
    const g = c.getContext("2d");
    for (let y = 0; y < a.h; y++)
      for (let x = 0; x < a.w; x++) {
        const col = a.get(x, y);
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(a.x0 - x0 + x, a.y0 - y0 + y, 1, 1);
      }
    return c;
  });
}
const cache = new Map();
const keep = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
const FRAMES = [0, 1, 2, 3];
/** Peixes novos: espécies 7 em diante, na ordem de FISH_ART. */
export const NEW_FISH = Object.keys(FISH_ART);
export const newFishSprite = (id, frame) => keep(`fish|${id}`, () => sheet(FRAMES.map((f) => paintFish(id, f))))[frame];

/** Metade do tamanho, com o contorno firme (os mariscos dentro da rede). */
function half(art) {
  const [w, h] = [Math.ceil(art.w / 2), Math.ceil(art.h / 2)];
  const cell = (x, y) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => art.get(x * 2 + i, y * 2 + j)).filter(Boolean);
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && cell(x, y).length > 1;
  const get = (x, y) => {
    if (!on(x, y)) return null;
    const rgb = cell(x, y).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    const rim = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1);
    const sum = (p) => p[0] + p[1] + p[2];
    if (rim) return `rgb(${rgb.reduce((a, b) => (sum(b) < sum(a) ? b : a))})`;
    return `rgb(${[0, 1, 2].map((i) => Math.round(rgb.reduce((a, p) => a + p[i], 0) / rgb.length))})`;
  };
  return { w, h, x0: Math.round(art.x0 / 2), y0: Math.round(art.y0 / 2), get };
}
/** Bicho andando na rede da pesca. */
export const walkerSprite = (id, frame) => {
  const b = BICHOS[id];
  return keep(`walk|${id}`, () => sheet(FRAMES.map((f) => (b.group === "marisco" ? half(paintShell(b.art, f)) : b.art === "siri" ? paintSiri(f) : paintCrab(f)))))[frame];
};

/** Sapo ou rã do lago. pose: "sit" · "croak" · "jump" */
export const frogSprite = (id, pose, night = false) =>
  keep(`frog|${id}|${pose}|${night}`, () => {
    const [c] = sheet([paintFrog(BICHOS[id].art, pose)]);
    if (night) {
      const g = c.getContext("2d");
      g.globalCompositeOperation = "source-atop";
      g.fillStyle = "rgba(14, 24, 62, 0.45)";
      g.fillRect(0, 0, c.width, c.height);
    }
    return c;
  });

/** Desenho parado de um bicho, para o ícone: { w, h, get } */
export const bichoArt = (id) => {
  const b = BICHOS[id];
  return b.group === "sapo" ? paintFrog(b.art) : b.group === "marisco" ? paintShell(b.art) : b.art === "siri" ? paintSiri() : paintCrab();
};
