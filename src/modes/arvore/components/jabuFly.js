/* =========================================================
   JABU PASSANDO AO FUNDO (o lado de fora do Santuário)
   Bem raramente ele atravessa o céu, atrás das árvores.
   A folha de quadros é a do voo pela metade do tamanho, por
   estar longe (public/skins/animais/jabu-voando-longe.png).
   (O jogo completo do Jabu é o Jabuia, um programa à parte.)
========================================================= */
import { loadSkinImage } from "../../../shared/skins.js";
import { FAR } from "./pixelWorld.js";

export const JABU_FAR = "animais/jabu-voando-longe.png"; // 36 quadros, 8 por linha
const COLS = 8;
const FRAMES = 36;
const FPS = 12;
const W = 159;
const H = 129;
const SPEED = 46; // pixels por segundo
const TRY = 60; // a cada minuto do lado de fora…
const CHANCE = 0.01; // …1% de chance de ele passar

export const newFly = () => ({ img: null, asked: false, on: false, next: 0, x: 0, y: 0, base: 0, face: 1, last: 0 });

/** Um passo: sorteia a hora de passar, anda e some depois da outra ponta da tela. `calm` = devagar, com o recado na tela. */
export function stepFly(J, t, cam, cw, calm) {
  if (!J.asked) {
    J.asked = true;
    J.next = t + TRY;
    loadSkinImage(JABU_FAR).then((img) => (J.img = img || null)).catch(() => {});
  }
  const dt = Math.min(0.05, Math.max(0, t - (J.last || t)));
  J.last = t;
  if (!J.img) return;
  const left = cam * FAR;
  if (!J.on) {
    if (t < J.next) return;
    J.next = t + TRY;
    if (Math.random() >= CHANCE) return;
    J.on = true;
    J.face = Math.random() < 0.5 ? 1 : -1;
    J.x = left + (J.face > 0 ? -W / 2 - 4 : cw + W / 2 + 4);
    J.base = 4 + Math.random() * 26;
  }
  J.x += J.face * SPEED * (calm ? 0.3 : 1) * dt;
  J.y = J.base + Math.sin(t * 0.9) * 5;
  const sx = J.x - left;
  if (!calm && (J.face > 0 ? sx > cw + W / 2 + 8 : sx < -W / 2 - 8)) {
    J.on = false;
    J.next = t + TRY;
  }
}
/** Canto de cima, à esquerda, na tela do jogo. */
const corner = (J, cam) => [Math.round(J.x - cam * FAR - W / 2), Math.round(J.y)];

export function drawFly(g, J, t, cam, cw) {
  if (!J.on || !J.img) return;
  const [x, y] = corner(J, cam);
  if (x > cw || x < -W) return;
  const i = Math.floor(t * FPS) % FRAMES;
  g.save();
  g.translate(x, y);
  if (J.face < 0) {
    g.translate(W, 0);
    g.scale(-1, 1);
  }
  g.drawImage(J.img, (i % COLS) * W, Math.floor(i / COLS) * H, W, H, 0, 0, W, H);
  g.restore();
}
/** O ponto (na tela do jogo, já sem a altura da câmera) está em cima dele? */
export function onFly(J, cam, sx, sy) {
  if (!J.on || !J.img) return false;
  const [x, y] = corner(J, cam);
  return sx > x + 8 && sx < x + W - 8 && sy > y + 8 && sy < y + H - 8;
}
/** Onde vai o recado: o meio dele, em cima e embaixo. */
export const flyBox = (J, cam) => {
  const [x, y] = corner(J, cam);
  return { x: x + W / 2, top: y + 6, bottom: y + H - 4 };
};
