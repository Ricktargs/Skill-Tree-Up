/* =========================================================
   ROCHAS EM PIXEL ART (estilo facetado)
   Contorno escuro, face de cima clara, lado direito escuro e
   rachaduras. Usadas na entrada da mina, nas paredes de dentro
   e nos minérios.
========================================================= */
const PALS = {
  cinza: { o: "#2f333b", d: "#5d626d", m: "#7f8590", l: "#a7acb5", h: "#c9ccd2" },
  escura: { o: "#16130f", d: "#2b2722", m: "#3a352f", l: "#4d473f", h: "#5d564d" }
};

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function inPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Rocha com a base em (cx, by). w × h em pixels. `seed` muda o formato.
 * `pal`: "cinza" (padrão) ou "escura" (paredes da mina).
 */
export function facetRock(g, cx, by, w, h, seed = 1, pal = "cinza") {
  const P = PALS[pal] || PALS.cinza;
  const r = rng(seed * 7919 + 13);
  const cy = by - h / 2;
  const n = 7;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.5;
    const k = 0.82 + r() * 0.22;
    pts.push([cx + Math.cos(a) * (w / 2) * k, Math.min(by, cy + Math.sin(a) * (h / 2) * k * (a > 0 && a < Math.PI ? 1.15 : 1))]);
  }
  const x0 = Math.floor(cx - w / 2 - 1);
  const x1 = Math.ceil(cx + w / 2 + 1);
  const y0 = Math.floor(cy - h / 2 - 1);
  const y1 = Math.ceil(by);
  const tilt = (r() - 0.5) * 0.6; // inclinação da face de cima
  const cut = -0.15 + r() * 0.25; // onde começa o lado escuro
  const inside = (x, y) => inPoly(x + 0.5, y + 0.5, pts);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const u = (x - cx) / (w / 2);
      const v = (y - cy) / (h / 2);
      let col;
      if (edge) col = P.o;
      else if (v < -0.25 + u * tilt) col = u < -0.2 && v < -0.5 ? P.h : P.l;
      else if (u > cut + v * 0.2) col = P.d;
      else col = P.m;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  // rachaduras
  g.fillStyle = P.o;
  const cracks = 1 + Math.floor(r() * 2);
  for (let k = 0; k < cracks; k++) {
    let x = cx + (r() - 0.5) * w * 0.4;
    let y = cy - h * 0.2 + r() * h * 0.3;
    const len = 3 + Math.floor(r() * (h / 4));
    for (let s = 0; s < len; s++) {
      if (inside(Math.round(x), Math.round(y))) g.fillRect(Math.round(x), Math.round(y), 1, 1);
      x += r() < 0.5 ? -1 : 1;
      y += 1;
    }
  }
}
