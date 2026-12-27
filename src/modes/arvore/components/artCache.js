/* =========================================================
   CENÁRIOS PRONTOS
   Cada cenário é desenhado uma vez só, na primeira vez que
   aparece, e fica guardado enquanto o app está aberto.
========================================================= */

/** Tela para MONTAR cenários: milhares de quadradinhos saem bem mais rápido na memória do que na placa de vídeo. */
export function softCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  return { c, g };
}

// o desenho pronto vai para uma tela comum, que é a rápida para mostrar a cada quadro
function settle(c) {
  const out = document.createElement("canvas");
  out.width = c.width;
  out.height = c.height;
  out.getContext("2d").drawImage(c, 0, 0);
  c.width = c.height = 0;
  return out;
}

const made = new Map();
/** Devolve o cenário `name`; só desenha de novo quando `key` (estação, nível…) muda. */
export function art(name, key, build) {
  const old = made.get(name);
  if (old && old.key === key) return old.value;
  const raw = build();
  // a praia não tem o fundo de perto (null)
  const value = !raw ? null : raw instanceof HTMLCanvasElement ? settle(raw) : { ...raw, c: settle(raw.c) };
  made.set(name, { key, value });
  return value;
}
/** Este cenário já está pronto? */
export const hasArt = (name, key) => made.get(name)?.key === key;
/** Guarda um cenário que veio pronto do segundo plano (sceneWarm.js). `rest` = luzes, tochas… (null: o desenho é só a tela). */
export function putArt(name, key, image, rest = null) {
  let value = null;
  if (image) {
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    c.getContext("2d").drawImage(image, 0, 0);
    image.close();
    value = rest ? { ...rest, c } : c;
  }
  made.set(name, { key, value });
}
const stamps = new Map();
/** Carimbo: desenho pequeno que se repete a cada quadro (nuvem, folha do lago…), pintado uma vez só. */
export function stamp(key, w, h, draw) {
  if (!stamps.has(key)) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    draw(c.getContext("2d"));
    stamps.set(key, c);
  }
  return stamps.get(key);
}
/** Joga tudo fora (a placa de vídeo reiniciou e apagou os desenhos). */
export const clearArt = () => {
  made.clear();
  stamps.clear();
};
