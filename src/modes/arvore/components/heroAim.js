// MIRA DAS SETAS DO CONTROLE: viram a arma ou a ferramenta sem andar.
// p.aimX / p.aimY = seta apertada agora · p.aimed = lado escolhido (vale até voltar a andar)

/** As setas do controle neste quadro. `top` = lugar visto de cima (horta, mina, madeireira). */
export function aimAt(p, x, y, top) {
  p.aimX = x;
  p.aimY = y;
  if ((!x && !y) || p.busy) return;
  if (top) {
    // duas setas juntas: continua na que já valia
    const flat = p.fdir === "left" || p.fdir === "right";
    p.fdir = x && (!y || flat) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up";
    if (x) p.face = x;
  } else if (x && !p.swim) {
    p.face = x;
    p.aimed = x;
  }
}
/** Mirando com as setas: andar não muda para onde ele olha. */
export const aiming = (p, top) => Boolean(top ? p.aimX || p.aimY : p.aimX && !p.swim);

/** De lado: para onde vai o tiro (seta para cima = para o alto; para baixo, só no ar). */
export function sideShot(p) {
  const y = p.aimY < 0 ? -1 : p.aimY > 0 && p.air ? 1 : 0;
  if (!y) return [p.face || 1, 0];
  return p.aimX ? [p.aimX * Math.SQRT1_2, y * Math.SQRT1_2] : [0, y];
}
/** Distância até um vaso: com a mira das setas, o do outro lado só ganha se não houver nenhum neste. */
export const aimGap = (p, x) => Math.abs(x - p.x) + (p.aimed && (x - p.x) * p.aimed < -2 ? 1000 : 0);
