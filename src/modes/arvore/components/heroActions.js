// =========================================================
// MOVIMENTOS DAS MÃOS (golpes, soco, picareta, regador, vara...)
// O braço gira no ombro e o item gira junto, mais um giro no punho.
// Medidas na grade do personagem (1 = 1 quadradinho).
// =========================================================
const SHOULDER = { x: 29, y: 26 };
const HAND = { x: 30, y: 32 };
const DX = HAND.x - SHOULDER.x;
const DY = HAND.y - SHOULDER.y;

// cada quadro: [momento 0–1, x, y, giro do braço, giro do punho]  ·  body: [momento, x, y]
const ACTIONS = {
  // picareta e machado: levanta por trás da cabeça e desce com força
  chop: { ms: 340, arm: [[0, 0, 0, 0, 0], [0.34, 0, -1, -130, 5], [0.58, 3, 1, -42, 122], [0.72, 3, 1, -40, 116], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [0.34, -1, -0.6], [0.58, 1.4, 0.8], [1, 0, 0]] },
  // espada: corte rápido e largo
  slash: { ms: 300, arm: [[0, 0, 0, 0, 0], [0.28, -1, -1, -120, -10], [0.6, 5, 0, -58, 160], [0.74, 4, 1, -40, 150], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [0.28, -1.2, 0], [0.6, 2, 0.6], [1, 0, 0]] },
  // qualquer outro item na mão: pancadinha
  bonk: { ms: 300, arm: [[0, 0, 0, 0, 0], [0.32, 0, -1, -125, 20], [0.6, 3, 1, -55, 80], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [0.32, -0.8, 0], [0.6, 1.2, 0.6], [1, 0, 0]] },
  // mão vazia: soco para a frente
  punch: { ms: 280, arm: [[0, 0, 0, 0, 0], [0.26, -3, 0, 35, 0], [0.5, 6, 0, -88, 0], [0.66, 6, 0, -88, 0], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [0.26, -1.2, 0], [0.5, 2, 0.4], [0.66, 2, 0.4], [1, 0, 0]] },
  // cajados: ergue e aponta
  cast: { ms: 380, arm: [[0, 0, 0, 0, 0], [0.26, -1, -3, -95, 55], [0.48, 4, -1, -72, 100], [0.72, 4, -1, -72, 100], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [0.26, -1, -0.6], [0.48, 1.4, 0], [1, 0, 0]] },
  // arco: mira para a frente, solta e dá um tranco
  bow: { ms: 400, arm: [[0, 0, 0, 0, 0], [0.18, 3, 0, -82, 127], [0.42, 3, 0, -82, 127], [0.52, 0, 0, -86, 124], [0.74, 2, 0, -82, 127], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [0.42, 0, 0], [0.52, -1.4, 0], [1, 0, 0]] },
  // regador: estica o braço, inclina o bico e balança
  water: { ms: 720, arm: [[0, 0, 0, 0, 0], [0.22, 2, 0, -58, 92], [0.4, 2, 0, -56, 102], [0.56, 2, 0.6, -58, 90], [0.76, 2, 0, -56, 102], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [0.22, 0.8, 0.4], [0.76, 0.8, 0.4], [1, 0, 0]] },
  // encher o regador: mergulha e puxa
  dip: { ms: 460, arm: [[0, 0, 0, 0, 0], [0.4, 3, 4, -30, 62], [0.62, 3, 4, -30, 48], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [0.4, 1, 1.6], [0.62, 1, 1.6], [1, 0, 0]] },
  // colher e plantar: abaixa a mão
  grab: { ms: 320, arm: [[0, 0, 0, 0, 0], [0.45, 4, 3, -40, 30], [0.62, 4, 3, -40, 30], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [0.45, 1, 1.6], [0.62, 1, 1.6], [1, 0, 0]] },
  // comer: leva à boca duas vezes
  eat: { ms: 620, arm: [[0, 0, 0, 0, 0], [0.24, -6, 0, -150, 150], [0.4, -4, 1, -145, 145], [0.56, -6, 0, -150, 150], [0.72, -4, 1, -145, 145], [1, 0, 0, 0, 0]], body: [[0, 0, 0], [1, 0, 0]] }
};

const armCss = (x, y, a) => `translate(${x}px, ${y}px) rotate(${a}deg)`;
const itemCss = (x, y, a, w) => `${armCss(x, y, a)} translate(${DX}px, ${DY}px) rotate(${w}deg) translate(${-DX}px, ${-DY}px)`;
const armNodes = (el, side = "R") => [...el.querySelectorAll(`.h2d-arm${side}`)];
// mão esquerda: o mesmo movimento no outro ombro. O item descansa virado para fora e vira para a frente no golpe
const LEFT = { sx: 11, hx: 10 };
const itemCssL = (x, y, a, w, rest) => `${armCss(x, y, a)} translate(${LEFT.hx - LEFT.sx}px, ${DY}px) rotate(${w}deg) scaleX(${rest ? 1 : -1}) translate(${LEFT.sx - LEFT.hx}px, ${-DY}px)`;
const isItem = (n) => n.classList.contains("h2d-held");
const ORIGIN = `${SHOULDER.x}px ${SHOULDER.y}px`;

const running = new WeakMap(); // o golpe de cada corpo (o de um não para o do outro)
/** Faz o movimento `kind` no personagem dentro de `el`. */
export function playAction(el, kind, left = false) {
  const A = ACTIONS[kind];
  if (!el || !A || el.querySelector(".pose-zip, .pose-swim")) return;
  (running.get(el) || []).forEach((a) => a.cancel());
  const list = [];
  running.set(el, list);
  const run = (n, frames) => list.push(n.animate(frames, { duration: A.ms, easing: "linear" }));
  armNodes(el, left ? "L" : "R").forEach((n) =>
    run(n, A.arm.map(([offset, x, y, a, w]) => ({ offset, easing: "ease-out", transformOrigin: left ? `${LEFT.sx}px ${SHOULDER.y}px` : ORIGIN, transform: !isItem(n) ? armCss(x, y, a) : left ? itemCssL(x, y, a, w, offset === 0 || offset === 1) : itemCss(x, y, a, w) })))
  );
  el.querySelectorAll(".h2d-head, .h2d-body").forEach((n) => run(n, A.body.map(([offset, x, y]) => ({ offset, easing: "ease-out", transform: `translate(${x}px, ${y}px)` }))));
}

/** Posição da vara em cada momento da pesca: { x, y, a, w }. */
export function rodPose(F, t) {
  const age = t - F.t0;
  const back = (pw) => ({ x: -1, y: -1 - pw, a: -70 - pw * 60, w: 20 - pw * 25 });
  if (F.phase === "charge") return back(0.5 - 0.5 * Math.cos(age * 3.4));
  if (F.phase === "cast") {
    // chicotada: de trás para a frente e volta ao descanso
    const k = Math.min(1, age / 0.16);
    const from = back(F.power || 0.5);
    const to = { x: 4, y: 0, a: -62, w: 92 };
    const mix = (p, q, u) => ({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, a: p.a + (q.a - p.a) * u, w: p.w + (q.w - p.w) * u });
    return k < 1 ? mix(from, to, k * k) : mix(to, { x: 2, y: 0, a: -40, w: 40 }, Math.min(1, (age - 0.16) / 0.3));
  }
  if (F.phase === "bite") return { x: 2, y: 0, a: -40, w: 48 + Math.sin(t * 40) * 6 };
  if (F.phase === "game") return { x: 0.5 + Math.sin(t * 9), y: 0, a: -58 + Math.sin(t * 5) * 7, w: 34 + Math.sin(t * 13) * 5 };
  return { x: 2, y: 0, a: -40, w: 40 + Math.sin(t * 2) * 1.5 };
}
/** Leva um ponto do item (grade do personagem) para onde ele está nessa posição. */
export function movedPoint(pt, q) {
  const rot = (x, y, d) => {
    const r = (d * Math.PI) / 180;
    return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  };
  const [wx, wy] = rot(pt.c - HAND.x, pt.r - HAND.y, q.w);
  const [ax, ay] = rot(wx + DX, wy + DY, q.a);
  return { c: SHOULDER.x + ax + q.x, r: SHOULDER.y + ay + q.y };
}
/** Prende a mão e a vara na posição `q` (ou solta, com null). */
export function holdArm(el, q) {
  if (!el) return;
  armNodes(el).forEach((n) => {
    const s = n.style;
    s.animation = q ? "none" : "";
    s.transition = q ? "none" : "";
    s.transformOrigin = q ? ORIGIN : "";
    s.transform = q ? (isItem(n) ? itemCss(q.x, q.y, q.a, q.w) : armCss(q.x, q.y, q.a)) : "";
  });
}
