/* =========================================================
   VENTO NOS COQUEIROS
   De vez em quando bate um ventinho: as fileiras de pixels do desenho andam de
   1 em 1 para o lado (nada fica borrado), mais em cima do que embaixo.
========================================================= */
const TRUNK = 80; // altura do tronco no desenho, mais ou menos até onde nascem as folhas
const EVERY = 50; // segundos entre uma chance de vento e outra
const LASTS = 7;
/** Força do vento agora (0 a 1): raro, e entra e sai de mansinho. */
export function palmWind(t) {
  const n = Math.floor(t / EVERY);
  const luck = Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5453) % 1;
  const k = (t - n * EVERY - 12) / LASTS;
  return luck < 0.6 && k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0;
}

/** Quantos pixels a fileira `up` (contada do chão) anda para o lado. */
export function palmShift(up, wind, t) {
  const h = Math.max(0, Math.min(1, (up - 6) / TRUNK));
  const leaves = up > TRUNK - 34 ? 1.3 * Math.sin(t * 6 + up / 7) * h : 0;
  return Math.round(wind * ((2.2 + 1.6 * Math.sin(t * 3)) * h * h + leaves));
}

/** Desenha o coqueiro (ou só as frutas dele) com o pé em (x, base). */
export function drawPalm(g, img, x, base, wind = 0, t = 0) {
  const { width: w, height: h } = img;
  const left = Math.round(x - w / 2);
  const foot = Math.round(base) + 4;
  if (!wind) return g.drawImage(img, left, foot - h);
  // fileiras vizinhas com o mesmo desvio vão juntas
  for (let from = 0; from < h; ) {
    const s = palmShift(from, wind, t);
    let to = from + 1;
    while (to < h && palmShift(to, wind, t) === s) to++;
    g.drawImage(img, 0, h - to, w, to - from, left + s, foot - to, w, to - from);
    from = to;
  }
}
