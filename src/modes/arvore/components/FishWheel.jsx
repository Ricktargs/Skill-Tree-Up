/* =========================================================
   RODA DA REDE (desenho): laguinho visto de cima, com a boia no
   meio, a rede numa fatia da água e o peixe dando voltas.
   As regras ficam em lib/fishGame.js.
========================================================= */
import { withKeys } from "../../../shared/controls.js";
import { GOLD, LINES, angleGap, isDeep } from "../lib/fishGame.js";
import { BICHOS } from "../lib/bichos.js";
import { tx } from "../../../i18n/index.jsx";
import { fishSprite } from "./lake.js";
import { walkerSprite } from "./waterSprites.js";
import { FISH_KIND } from "./fishKinds.js";
import { PixelIcon } from "./pixelIcons.jsx";
import { rock } from "./rocks.js";
import { softCanvas } from "./artCache.js";
import { STONE } from "./stoneTones.js";
import { hash } from "./villageTree.js";

const N = 156;
const C = N / 2;
const EDGE = 62; // onde a água acaba
const FAR = 51; // volta de fora
const NEAR = 18; // última volta antes da boia
const TAU = Math.PI * 2;
const dot = (g, x, y, c, w = 1, h = 1) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};
const laneOf = (G, pulls) => FAR - ((FAR - NEAR) * pulls) / Math.max(1, G.rules.pulls - 1);

/* ---------- fundo parado: água, plantas e pedras em volta ---------- */
let pond = null;
function pondArt() {
  if (pond) return pond;
  const { c, g } = softCanvas(N, N);
  const W = ["#123f5c", "#19547a", "#216c94", "#2c86ad", "#3f9fc2"];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = x - C + 0.5;
      const dy = y - C + 0.5;
      const d = Math.hypot(dx, dy) + (hash(x >> 2, y >> 2, 3) - 0.5) * 3;
      if (d > EDGE + 4) continue;
      // fundo no meio, raso na beirada, com ondinhas
      let k = (d / EDGE) * 3.6 + Math.sin(dx * 0.16 + Math.sin(dy * 0.11) * 2) * 0.35 + (hash(x >> 1, y, 4) - 0.5) * 0.5;
      if (dx + dy < -EDGE * 0.9) k -= 1; // sombra das pedras de cima
      dot(g, x, y, W[Math.max(0, Math.min(4, Math.round(k)))]);
    }
  // areia e pedrinhas no raso
  for (let i = 0; i < 60; i++) {
    const a = hash(i, 1, 6) * TAU;
    const r = EDGE - 2 - hash(i, 2, 6) * 6;
    dot(g, C + Math.cos(a) * r, C + Math.sin(a) * r, i % 3 ? "#5aa9b8" : "#c9b98a", 1 + (i % 2), 1);
  }
  // pedras em volta, das de trás para as da frente
  const ring = Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * TAU + (hash(i, 3, 7) - 0.5) * 0.1;
    return [C + Math.cos(a) * (EDGE + 6), C + Math.sin(a) * (EDGE + 6) + 6, i];
  }).sort((p, q) => p[1] - q[1]);
  ring.forEach(([x, y, i]) => rock((a, b, col) => dot(g, a, b, col), Math.round(x), Math.round(y), 17 + Math.floor(hash(i, 4, 7) * 5), 12 + Math.floor(hash(i, 5, 7) * 3), i + 700, STONE[i % 4], { moss: i % 3 === 0 ? 0.5 : 0 }));
  // folhas de vitória-régia encostadas na beirada
  [[0.6, 7], [0.85, 5], [2.5, 6], [4.1, 7], [4.35, 5]].forEach(([a, r], n) => {
    const x = C + Math.cos(a) * (EDGE - 3);
    const y = C + Math.sin(a) * (EDGE - 3);
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const d = Math.hypot(i, j * 1.25);
        if (d > r || Math.abs(Math.atan2(j, i) - 0.5) < 0.3) continue;
        dot(g, x + i, y + j, d > r - 1 ? "#1d5a2c" : i + j < -r * 0.5 ? "#7cc95a" : (i + j) % 4 === 0 ? "#2f7d3a" : "#46a046");
      }
    if (n % 2 === 0) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([i, j]) => { dot(g, x + i * 2, y + j * 2 - 1, "#f9a8d4", 2, 2); dot(g, x, y - 1, "#fde047", 2, 2); });
  });
  return (pond = c);
}

/* ---------- rede: malha numa fatia da água ---------- */
const mask = [];
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    const d = Math.hypot(x - C + 0.5, y - C + 0.5);
    if (d > 9 && d < EDGE - 3) mask.push([x, y, d, Math.atan2(y - C + 0.5, x - C + 0.5)]);
  }
let net = null;
function netArt(at, half, glow) {
  const key = `${at.toFixed(3)}|${half}|${glow}`;
  if (net && net.key === key) return net.c;
  const c = net ? net.c : softCanvas(N, N).c;
  const g = c.getContext("2d");
  const img = g.createImageData(N, N);
  const D = img.data;
  const put = (x, y, r, q, b, a) => D.set([r, q, b, a], (y * N + x) * 4);
  for (const [x, y, d, ang] of mask) {
    const gap = Math.abs(angleGap(ang, at));
    if (gap > half) continue;
    const side = (half - gap) * d; // distância até a haste, em pixels
    const gold = gap < half * GOLD;
    const knot = (x + y) % 6 === 0 || (x - y + 600) % 6 === 0;
    if (side < 2.4) put(x, y, ...(side < 0.9 ? [75, 46, 20] : [201, 146, 87]), 255);
    else if (d > EDGE - 6) put(x, y, ...(d > EDGE - 4.2 ? [75, 46, 20] : [201, 146, 87]), 255);
    else if (gold) put(x, y, ...(knot ? [255, 246, 189] : [250, 204, 21]), knot ? 240 : glow ? 190 : 120);
    else put(x, y, ...(knot ? [255, 248, 231] : [190, 242, 160]), knot ? 215 : glow ? 130 : 62);
  }
  g.putImageData(img, 0, 0);
  net = { key, c };
  return c;
}

/* ---------- um quadro ---------- */
export function drawFishWheel(canvas, G) {
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, N, N);
  g.drawImage(pondArt(), 0, 0);
  const t = G.t;
  const ev = G.event;
  const since = ev ? t - ev.t : 9;
  const hit = ev && (ev.type === "pull" || ev.type === "perfect") && since < 0.45;
  const missed = ev && ev.type === "miss" && since < 0.45;

  // voltas que faltam até a boia
  for (let k = G.pulls; k < G.rules.pulls; k++) {
    const r = laneOf(G, k);
    const n = Math.round(r * 6.3);
    for (let i = 0; i < n; i++) if (i % 11 < 5) dot(g, C + Math.cos((i / n) * TAU + t * 0.12) * r, C + Math.sin((i / n) * TAU + t * 0.12) * r, k === G.pulls ? "rgba(224, 247, 255, 0.6)" : "rgba(190, 230, 245, 0.2)");
  }
  // rede (escorrega quando muda de lugar)
  const slide = Math.min(1, (t - G.netAt) / 0.3);
  const at = G.netFrom + angleGap(G.net, G.netFrom) * (1 - (1 - slide) ** 3);
  g.globalAlpha = G.phase === "lose" ? 0.35 : 1;
  g.drawImage(netArt(at, G.rules.net, hit), 0, 0);
  g.globalAlpha = 1;

  // caranguejo, siri e mariscos no fundo. Preso: vem para a boia. Escapou: some para fora
  G.walkers.forEach((c) => {
    const u = c.state ? (t - c.at) / 0.6 : 0;
    if (u >= 1) return;
    const r = c.state === "got" ? c.r * (1 - u) : c.r + u * 26;
    const slow = c.v < 0.2;
    const img = walkerSprite(c.id, G.phase === "win" || G.phase === "lose" ? 0 : Math.floor(t * (slow ? 2 : c.state === "away" ? 16 : 8)) % 4);
    const [x, y] = [Math.round(C + Math.cos(c.a) * r), Math.round(C + Math.sin(c.a) * r)];
    g.save();
    g.globalAlpha = c.state ? 1 - u * 0.8 : G.phase === "lose" ? 0.5 : 1;
    g.translate(x, y);
    if (slow && -Math.sin(c.a) * c.dir < 0) g.scale(-1, 1); // o pezinho puxa a concha
    g.fillStyle = "rgba(6, 28, 46, 0.35)";
    g.fillRect(-Math.round(img.width * 0.35), Math.round(img.height / 2) - 1, Math.round(img.width * 0.7), 2);
    g.drawImage(img, -Math.round(img.width / 2), -Math.round(img.height / 2));
    g.restore();
  });

  // peixe: a volta vai encolhendo a cada puxão
  G.r = G.r === undefined ? FAR : G.r + ((G.phase === "win" ? 0 : G.phase === "lose" ? EDGE + 16 : laneOf(G, G.pulls)) - G.r) * (G.phase === "lose" ? 0.05 : 0.16);
  const fx = C + Math.cos(G.a) * G.r;
  const fy = C + Math.sin(G.a) * G.r;
  const deep = isDeep(G);

  // linha da boia até o peixe
  if (G.phase !== "lose") {
    const len = Math.max(1, Math.round(G.r * (deep ? 0.4 : 1))); // no fundo a linha some na água
    const shake = missed || G.warnAt ? 1.6 : 0.5;
    for (let i = 6; i < len; i++) {
      const w = Math.sin(i * 0.35 + t * 30) * shake * Math.sin((i / len) * Math.PI);
      dot(g, C + Math.cos(G.a) * i - Math.sin(G.a) * w, C + Math.sin(G.a) * i + Math.cos(G.a) * w, missed ? "#ff6b6b" : "rgba(255, 255, 255, 0.85)");
    }
  }
  // boia
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const d = Math.hypot(x, y); if (d <= 5.3) dot(g, C + x, C + y, d > 4.3 ? "#24160d" : y < 0 ? (x + y < -3 ? "#ff9a94" : "#dc2f3c") : x < 0 ? "#ffffff" : "#d5dbe4"); }

  if (G.phase !== "win") {
    if (deep) {
      // mergulhou: só bolhas
      for (let i = 0; i < 5; i++) {
        const u = (t * 1.6 + i * 0.37) % 1;
        const s = i % 2 ? 2 : 3;
        dot(g, fx + Math.sin(i * 2.4) * 5, fy + Math.cos(i * 1.7) * 3 - u * 7, u > 0.7 ? "rgba(224, 247, 255, 0.5)" : "#e0f7ff", s, s);
      }
    } else {
      const img = fishSprite(FISH_KIND[G.fish.id], false, Math.floor(t * (t < G.dashUntil ? 18 : 9)) % 4);
      // olha para onde nada (no alto e embaixo da roda o lado troca)
      const vx = -Math.sin(G.a) * G.dir;
      if (Math.abs(vx) > 0.15 || !G.face) G.face = vx < 0 ? -1 : 1;
      const tilt = Math.max(-0.7, Math.min(0.7, Math.cos(G.a) * G.dir * G.face * 0.7));
      g.save();
      g.translate(Math.round(fx), Math.round(fy));
      g.globalAlpha = G.phase === "lose" ? Math.max(0, 1 - (t - G.phaseAt) / 0.8) : 1;
      g.scale(G.face, 1);
      g.rotate(tilt);
      g.drawImage(img, -Math.round(img.width / 2), -Math.round(img.height / 2));
      g.restore();
      // rastro quando dispara
      if (t < G.dashUntil) for (let i = 1; i < 6; i++) dot(g, C + Math.cos(G.a - G.dir * i * 0.13) * G.r, C + Math.sin(G.a - G.dir * i * 0.13) * G.r + (i % 2 ? 2 : -2), "rgba(224, 247, 255, 0.8)", 2, 1);
    }
    // vai aprontar: "!"
    if (G.warnAt) {
      const y = fy - 21 - Math.abs(Math.sin(t * 14)) * 3;
      dot(g, fx - 2, y, "#24160d", 5, 12);
      dot(g, fx - 1, y + 1, "#ffd23f", 3, 6);
      dot(g, fx - 1, y + 8, "#ffd23f", 3, 3);
    }
  }
  // respingos do puxão
  if (hit || missed) {
    const n = ev.type === "perfect" ? 16 : 9;
    const far = 4 + since * 48;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ev.t;
      dot(g, fx + Math.cos(a) * far, fy + Math.sin(a) * far * 0.8, missed ? "#ff9a94" : ev.type === "perfect" ? (i % 2 ? "#fde047" : "#ffffff") : "#e0f7ff", since < 0.2 ? 2 : 1, since < 0.2 ? 2 : 1);
    }
  }
}

/* ---------- a janelinha ---------- */
const NOTE = {
  pull: ["Boa!", "#bdf28c"],
  perfect: ["No meio da rede: vale 2!", "#ffe066"],
  miss: ["Fora da rede!", "#ff9a94"],
  warn: ["Ele vai aprontar...", "#ffd23f"],
  dive: ["Mergulhou! Siga as bolhas", "#a9dcf0"]
};
const HABITS = { dive: "mergulha", dash: "dispara", move: "a rede muda de lugar", turn: "vira de lado" };
/** `view` = { fish, rules, phase, note, lines, pulls, result } · `api` = { canvas, clock, hit, quit } */
export default function FishWheel({ view, api, touch }) {
  const { fish, rules, phase, note, lines, pulls, result, haul = [] } = view;
  const over = phase === "win" || phase === "lose";
  const habits = Object.keys(HABITS).filter((k) => rules[k]).map((k) => tx(HABITS[k]));
  const [text, color] = over
    ? [result, phase === "win" ? "#bdf28c" : "#ff9a94"]
    : phase === "intro"
      ? [habits.length ? `${tx("Cuidado")}: ${habits.slice(0, 2).join(" · ")}` : tx("Fisgou! Prepare-se..."), "#ffeccb"]
      : NOTE[note]
        ? [tx(NOTE[note][0]), NOTE[note][1]]
        : [withKeys(tx(touch ? "Toque quando ele cruzar a rede" : "Clique ou Num3 quando ele cruzar a rede")), "#ffeccb"];
  return (
    <div
      className={`pw-fishgame ${phase} ${view.side > 0 ? "lake-right" : "lake-left"} ${note === "miss" ? "bad" : ""}`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.button === 0) api.hit();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="pw-fg-box">
        <div className="pw-fg-head">
          <PixelIcon id={`fish:${fish.id}`} />
          <div>
            <b>{tx(fish.name)}</b>
            <small style={{ color: fish.color }}>{tx(fish.rarity)}</small>
          </div>
          <span className="pw-fg-lines" role="img" aria-label={`${tx("Fios da linha")}: ${lines}/${LINES}`} title={tx("Fios da linha: cada erro arrebenta um")}>
            {Array.from({ length: LINES }, (_, i) => <i key={i} className={i < lines ? "" : "off"} />)}
          </span>
          <button type="button" aria-label={tx("Soltar o peixe")} title={tx("Soltar o peixe")} onPointerDown={(e) => e.stopPropagation()} onClick={api.quit}>
            <svg viewBox="0 0 10 10" width="12" height="12" aria-hidden="true"><path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="2.2" /></svg>
          </button>
        </div>
        <div className="pw-fg-pond">
          <canvas ref={api.canvas} width={N} height={N} />
          {phase === "win" && <PixelIcon id={`fish:${fish.id}`} className="pw-fg-prize" />}
          {haul.length > 0 && phase !== "lose" && (
            <span className="pw-fg-haul" aria-label={haul.map((id) => tx(BICHOS[id].name)).join(", ")}>
              {haul.map((id, i) => <PixelIcon key={i} id={`bicho:${id}`} />)}
            </span>
          )}
        </div>
        <div className="pw-fg-clock"><i ref={api.clock} /></div>
        <p style={{ color }} aria-live="polite">{text}</p>
        <span className="pw-fg-steps" aria-label={`${pulls}/${rules.pulls}`}>
          {Array.from({ length: rules.pulls }, (_, i) => <i key={i} className={i < pulls ? "on" : ""} />)}
        </span>
      </div>
    </div>
  );
}
