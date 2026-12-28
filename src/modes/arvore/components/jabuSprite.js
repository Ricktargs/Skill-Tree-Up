/* =========================================================
   JABU NA TELA: mostra as folhas de quadros prontas
   (public/skins/animais/jabu-*.png). O desenho é o jabuArt.js.
   As medidas de cada folha ficam no jabuFrames.js.
========================================================= */
import { loadSkinImage } from "../../../shared/skins.js";
import { TIME } from "../lib/jabu.js";
import { COLS, JABU, jabuSkin } from "./jabuFrames.js";

/** Carrega as folhas já abertas na memória (senão o primeiro quadro de cada uma engasga). */
export async function loadJabu() {
  const out = {};
  const ok = await Promise.all(Object.keys(JABU).map(async (id) => {
    const img = await loadSkinImage(jabuSkin(id));
    if (img) out[id] = await createImageBitmap(img);
    return Boolean(img);
  }));
  return ok.every(Boolean) ? out : null;
}
export const freeJabu = (art) => art && Object.values(art).forEach((b) => b.close());

// deitar e pousar são as mesmas folhas de trás para a frente
const SHEET = { deitando: "levantando", pousando: "decolando" };
/** Folha e quadro de agora. */
export function jabuFrameOf(J) {
  const id = SHEET[J.st] || J.st;
  const A = JABU[id];
  if (!TIME[J.st]) return { id, A, i: Math.floor(J.clock * A.fps) % A.n };
  const i = Math.min(A.n - 1, Math.floor((J.t / TIME[J.st]) * A.n));
  return { id, A, i: SHEET[J.st] ? A.n - 1 - i : i };
}
/** Onde ficam os pés do personagem na sela, contando do pé do Jabu. */
export function seatOf(J) {
  const { A, i } = jabuFrameOf(J);
  const [x, y] = A.seat[i];
  return { x: (x - A.ax) * J.face, y: y - A.ay + 9 };
}
/**
 * Desenha com o pé em (x, y). `front` = só o que fica na frente de quem está na sela:
 * tudo menos o vão entre a beirada do cesto e a copa.
 */
export function drawJabu(g, art, J, x, y, { alpha = 1, front = false } = {}) {
  const { id, A, i } = jabuFrameOf(J);
  g.save();
  g.globalAlpha = alpha;
  g.translate(Math.round(x), Math.round(y));
  if (J.face < 0) g.scale(-1, 1);
  g.translate(-A.ax, -A.ay);
  if (front) {
    const [sx, sy, a] = A.seat[i];
    g.beginPath();
    g.rect(-2, -2, A.w + 4, A.h + 4);
    [[-13, -4], [-13, -34], [63, -34], [63, -4]].forEach(([p, q], k) => g[k ? "lineTo" : "moveTo"](Math.round(sx + p - q * a), Math.round(sy + q + p * a)));
    g.closePath();
    g.clip("evenodd");
  }
  g.drawImage(art[id], (i % COLS) * A.w, Math.floor(i / COLS) * A.h, A.w, A.h, 0, 0, A.w, A.h);
  g.restore();
}
