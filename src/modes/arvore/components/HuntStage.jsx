/* =========================================================
   CAÇADA NA MATA (tela)
   Abre pelo totem da madeireira. As regras ficam no lib/hunt.js;
   aqui é só mostrar, ler o teclado e tocar os sons.
   Camadas: chão e quem está atrás · personagem (HTML) · quem está
   na frente · números.
   W A S D anda · 1 golpe · 2 arma · 3 raízes · 4 esquiva ·
   5 escudo · 6 orbe · 7 poção de regeneração · Esc pausa
   Com FIGHT desligado (lib/hunt.js) é só passeio: anda, Esc e o
   Jabu (lib/jabu.js): 1 sobe e desce · Espaço voa e pousa (a pé,
   pula) · 3 apito ou jabuticaba · 8 inventário
========================================================= */
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { HeroModel } from "../../../atualizacao2_0/Hero.jsx";
import { tx, useLanguage } from "../../../i18n/index.jsx";
import { isPadOn, nameOf, useControls } from "../../../shared/controls.js";
import { WHISTLE_ID, countItem, giveWhistle, hasWhistle, isStar, removeItem, starId } from "../lib/garden.js";
import { healOf, potionItem } from "../lib/potions.js";
import { sfx } from "../lib/sound";
import {
  COOLDOWN, FIGHT, HUNT_ESSENCES, HUNT_ESSENCE_IDS, LAIR_QUIET, MAP_H, MAP_W, MOBS, OVER, PLACES, POWERS, RARITY, UPGRADES, UPGRADE_IDS, UP_MAX,
  bankHunt, buyUpgrade, cleanHunt, haul, newHunt, placeOf, setTier, stepHunt, takeCard, topTier, undoUpgrade, upCost, upLevel, castSkill as cast, xpNeed
} from "../lib/hunt.js";
import { newHop, pressHop, stepHop } from "../lib/hop.js";
import { call, canRide, feed, fly, inAir, leave, newJabu, ride, stepJabu } from "../lib/jabu.js";
import { playAction } from "./heroActions.js";
import { MINI, drawTree, miniMap, paintForest, treesIn } from "./huntMap.js";
import { MOB_POSES, mobArt } from "./huntMobs.js";
import { drawJabu, freeJabu, loadJabu, seatOf } from "./jabuSprite.js";
import "./HuntStage.css";

const Hero = memo(HeroModel);
const VIEW_H = 430; // quantos pixels de arte cabem na altura da tela
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const IN_SEAT = 0.7; // tamanho do personagem dentro da sela do Jabu
const CLOUD = ["#ffffff", "#eef5fc", "#b4cdea"];
const BERRY = "food:jabuticaba"; // o que o Jabu come
const berryOf = (g) => [BERRY, starId(BERRY)].find((id) => countItem(g, id) > 0);
/** Coração de pixels, com contorno. */
const HEART = [".oo.oo.", "oaboaao", "obaaaao", "oaaaaco", ".oaaco.", "..oco..", "...o..."];
const HEART_COLS = { o: "#5a1030", a: "#f0476f", b: "#ffd3dc", c: "#c42a55" };
const GOLD_COLS = { o: "#6b3a06", a: "#ffc93a", b: "#fffbd6", c: "#e0941a" };
function heart(g, x, y, k, C) {
  const X = Math.round(x);
  const Y = Math.round(y);
  HEART.forEach((r, j) => [...r].forEach((q, i) => {
    if (q === ".") return;
    g.fillStyle = C[q];
    g.fillRect(X + (i - 3) * k, Y + (j - 3) * k, k, k);
  }));
}
const POTION = "regeneracao";
const STARS = [3, 2, 1];
const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;

/* ---------- ícones (traço na cor do texto) ---------- */
const ICONS = {
  golpe: "M5 19L16 8M13 5l6 6M4 16l4 4M18 3c2 2 3 4 3 7",
  raizes: "M12 21V9M12 13c-1-4-4-5-6-4M12 11c1-5 4-6 6-5M12 17c-2-2-5-2-7 0M12 16c2-2 5-2 7 1M4 21h16",
  esquiva: "M3 7h9M3 12h13M3 17h9M16 7l5 5-5 5",
  escudo: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 7v10M8 11h8",
  orbe: "M12 5a7 7 0 100 14 7 7 0 000-14M12 1v2M12 21v2M1 12h2M21 12h2M9 10c0-1 1-2 2-2",
  vida: "M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0112 7a4.500 4.500 0 019 1.500C21 12 19 15 12 20z",
  lamparina: "M9 3h6M8 6h8l1 3v9H7V9zM7 21h10M12 10c2 2 2 5 0 5s-2-3 0-5",
  tiro: "M4 20L15 9M11 5l8 0 0 8M4 14l3-3M10 20l3-3",
  sorte: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6",
  furia: "M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 1-5 1-8z",
  pressa: "M13 2L5 13h6l-1 9 9-12h-7z",
  folego: "M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0112 7a4.500 4.500 0 019 1.500C21 12 19 15 12 20zM12 9v6M9 12h6",
  passo: "M8 3c3 0 3 7 1 9H5c0-4 0-9 3-9zM5 15h4v3H5zM17 6c-3 0-3 7-1 9h4c0-4 0-9-3-9zM16 18h4v3h-4z",
  mira: "M12 5a7 7 0 100 14 7 7 0 000-14M12 2v6M12 16v6M2 12h6M16 12h6",
  ima: "M5 4v8a7 7 0 0014 0V4h-4v8a3 3 0 01-6 0V4zM5 8h4M15 8h4",
  ponta: "M3 15L14 4M9 4h5v5M9 21L20 10M15 10h5v5",
  partido: "M3 21l8-8M11 13V4M11 13h9M8 7l3-3 3 3M17 10l3 3-3 3",
  fura: "M2 12h18M16 7l5 5-5 5M8 5v14M12 5v14",
  espinhos: "M12 2l2 6 6-3-3 6 5 1-5 2 3 6-6-3-2 5-2-5-6 3 3-6-5-2 5-1-3-6 6 3z",
  colheita: "M12 21V8M12 12C7 12 5 9 5 5c5 0 7 3 7 7M12 15c4 0 6-2 7-6-5-1-7 2-7 6",
  oleo: "M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11zM9 14a3 3 0 003 3",
  vagalumes: "M6 8a2 2 0 100 4 2 2 0 000-4M17 5a2 2 0 100 4 2 2 0 000-4M14 15a2 2 0 100 4 2 2 0 000-4M6 5v1M3 7l1 1M17 2v1M21 4l-1 1M14 21v1M18 19l-1-1",
  rastro: "M2 17h6M4 13h5M15 8c1 3 5 4 5 8a5 5 0 01-10 0c0-2 2-3 2-5 1 1 2 2 2 3 1-2 1-4 1-6z",
  renascer: "M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6M12 10c0-4 3-6 7-6 0 4-3 6-7 6M7 21h10"
};
const Icon = ({ id }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
    <path d={ICONS[id] || ICONS.golpe} />
  </svg>
);
export const EssenceGem = ({ id }) => (
  <svg className="hunt-gem" viewBox="0 0 7 9" shapeRendering="crispEdges" aria-hidden="true">
    <path fill="#17101f" d="M3 0h1v1h1v1h1v1h1v3H6v1H5v1H4v1H3V8H2V7H1V6H0V3h1V2h1V1h1z" />
    <path fill={HUNT_ESSENCES[id].color} d="M3 1h1v1h1v1h1v3H5v1H4v1H3V7H2V6H1V3h1V2h1z" />
    <path fill="#fff" fillOpacity="0.75" d="M2 3h1v2H2z" />
  </svg>
);

/* ---------- pinceladas ---------- */
const box = (g, x, y, w, h, c) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const discs = new Map();
/** Bolinha de pixels, guardada (as magias desenham várias por quadro). */
function dot(g, x, y, r, c) {
  const key = `${r.toFixed(1)}|${c}`;
  let d = discs.get(key);
  if (!d) {
    const n = Math.ceil(r);
    d = document.createElement("canvas");
    d.width = d.height = n * 2 + 1;
    const q = d.getContext("2d");
    q.fillStyle = c;
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (i * i + j * j <= r * r + 0.4) q.fillRect(i + n, j + n, 1, 1);
    discs.set(key, d);
  }
  g.drawImage(d, Math.round(x) - (d.width >> 1), Math.round(y) - (d.height >> 1));
}
const glows = new Map();
function glowOf(c) {
  if (!glows.has(c)) {
    const k = document.createElement("canvas");
    k.width = k.height = 64;
    const q = k.getContext("2d");
    const d = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, `${c}88`);
    d.addColorStop(1, `${c}00`);
    q.fillStyle = d;
    q.fillRect(0, 0, 64, 64);
    glows.set(c, k);
  }
  return glows.get(c);
}
const glow = (g, x, y, r, c) => g.drawImage(glowOf(c), x - r, y - r, r * 2, r * 2);
const oval = (g, x, y, w, h, c) => {
  g.fillStyle = c;
  for (let j = -Math.floor(h); j <= h; j++) {
    const u = Math.round(Math.sqrt(Math.max(0, 1 - (j / h) ** 2)) * w);
    g.fillRect(Math.round(x) - u, Math.round(y) + j, u * 2, 1);
  }
};
const TINT = {
  spell: ["#2b6fd8", "#5fc4ff", "#f2fffa"], star: ["#d99a1f", "#ffe36a", "#ffffff"], leaves: ["#2f7a3f", "#8ee05a", "#f4ffe0"], fly: ["#c4541a", "#ffc043", "#fffbd6"],
  orbe: ["#8d49b4", "#f07af0", "#fff0ff"], esporo: ["#5f2c86", "#d070f0", "#fff0ff"], fogo: ["#c4541a", "#ffc043", "#fffbd6"]
};
function bolt(g, x, y, a, C, n = 6, r0 = 4) {
  for (let i = n; i >= 0; i--) dot(g, x - Math.cos(a) * i * 3.2, y - Math.sin(a) * i * 3.2, Math.max(1, r0 - i * 0.5), i > n / 2 ? C[0] : C[1]);
  dot(g, x, y, r0 * 0.55, C[2]);
}
function arrow(g, x, y, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  for (let i = 0; i < 17; i++) box(g, x - c * i, y - s * i, 2, 2, i < 3 ? "#d9e2ea" : i > 13 ? "#d6453d" : "#8a5a3e");
  box(g, x + c, y + s, 1, 1, "#ffffff");
}
// corte da espada ou da picareta: meia-lua que voa
function moon(g, x, y, a, R, k = 1) {
  for (let i = -9; i <= 9; i++) {
    const b = a + i * 0.115;
    const w = (1 - Math.abs(i) / 10) * 5 * k;
    for (let j = 0; j < w; j++) box(g, x + Math.cos(b) * (R - j), y + Math.sin(b) * (R - j) * 0.85, 2, 2, j < 1.5 ? "#ffffff" : j < 3 ? "#bfe9ff" : "#6fb6e8");
  }
}
// raízes que saem do chão
function spikes(g, x, y, r, k, C = ["#5e3b35", "#8a5a3e", "#b98350"]) {
  const up = k < 0.25 ? k / 0.25 : k > 0.7 ? Math.max(0, (1 - k) / 0.3) : 1;
  for (const [a, b, h] of [[-0.62, -0.1, 24], [-0.22, 0.16, 42], [0.2, -0.16, 34], [0.6, 0.08, 22], [0.02, 0.3, 26]]) {
    const H = h * up * clamp(r / 50, 0.7, 1.3);
    for (let j = 0; j < H; j++) {
      const w = Math.max(1, 7 * (1 - j / H));
      const X = x + a * r + Math.sin(j * 0.14 + a * 9) * 3;
      box(g, X - w / 2 - 1, y + b * r - j, w + 2, 1, "#17101f");
      box(g, X - w / 2, y + b * r - j, w, 1, C[0]);
      box(g, X - w / 2, y + b * r - j, w * 0.45, 1, j % 6 ? C[1] : C[2]);
    }
  }
}
const GEM = { raiz: ["#3a7a45", "#a9d45f"], brasa: ["#c4541a", "#ffc043"], flor: ["#7a2aa8", "#f07af0"] };
function gem(g, x, y, e) {
  [1, 3, 5, 7, 7, 5, 3, 1].forEach((w, j) => box(g, x - (w >> 1), y - 8 + j, w, 1, "#17101f"));
  [1, 3, 5, 5, 3, 1].forEach((w, j) => box(g, x - (w >> 1), y - 7 + j, w, 1, GEM[e][j < 3 ? 1 : 0]));
  box(g, x - 1, y - 6, 1, 2, "#ffffff");
}

/* ---------- mobs ---------- */
const ROBE = { cernudo: true, corca: true }; // sem pernas: o manto balança
function poseOf(m, t) {
  if (m.kind === "boi") {
    if (m.st === "chop") return m.t < 0.72 ? "up" : "down";
    if (m.moving) return ["a", "idle", "b", "idle"][Math.floor(t * (m.st === "charge" ? 14 : 6) + m.id) % 4];
    return "idle";
  }
  if (m.kind === "galhada") {
    if (m.st === "sleep") return "sleep";
    if (m.st === "aim" || m.st === "charge" || m.st === "roots") return "low";
    if (m.moving) return ["a", "idle", "b", "idle"][Math.floor(t * 7) % 4];
    return "idle";
  }
  return m.st === "walk" ? "idle" : "up";
}
/** Desenha o mob com o pé em (x, y). `k` = quanto já saiu do chão (0 a 1). */
function drawMob(g, m, x, y, t, { alpha = 1, k = 1 } = {}) {
  const A = mobArt(m.kind, poseOf(m, t));
  const flash = m.hit < 0.09; // clarão ao levar um golpe
  const flip = m.kind === "galhada" ? m.face > 0 : m.face < 0;
  const lift = m.moving && !m.root ? Math.abs(Math.sin(t * (ROBE[m.kind] ? 5 : 9) + m.id)) * 2 : 0;
  const shake = m.st === "aim" ? Math.sin(t * 50) * 1.5 : 0;
  const lean = m.st === "charge" ? 9 * m.face : 0;
  const img = A.c;
  const h = Math.round(img.height * k);
  g.save();
  g.globalAlpha = alpha;
  g.translate(Math.round(x + shake), Math.round(y - lift));
  if (flip) g.scale(-1, 1);
  // em faixas: o corpo balança de leve e se inclina na investida
  const bands = 8;
  const each = Math.ceil(img.height / bands);
  for (let i = 0; i < bands; i++) {
    const sy = i * each;
    const sh = Math.min(each, h - sy);
    if (sh <= 0) break;
    const high = 1 - sy / img.height;
    const sway = Math.sin(t * 2.2 + m.id * 1.7 - high * 1.5) * (ROBE[m.kind] ? (m.moving ? 2.4 : 1.4) * (1.15 - high) : 0.9 * high);
    g.drawImage(img, 0, sy, img.width, sh, Math.round(-A.ax + sway + (flip ? -1 : 1) * lean * high * high), sy - h, img.width, sh);
    if (flash) {
      g.globalAlpha = alpha * 0.45;
      g.drawImage(A.white, 0, sy, img.width, sh, Math.round(-A.ax + sway + (flip ? -1 : 1) * lean * high * high), sy - h, img.width, sh);
      g.globalAlpha = alpha;
    }
  }
  g.restore();
  return { A, flip };
}

/* ---------- acampamento: escolher a mata e as melhorias ---------- */
function Camp({ garden, update, Win, onStart, onClose }) {
  const h = cleanHunt(garden.hunt);
  const [msg, setMsg] = useState("");
  useKeys((e) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "Enter" || (e.code || "") === "Numpad1" || e.code === "Digit1") onStart();
    else return false;
    return true;
  });
  // Ctrl+Z desfaz a compra (devolve as essências) e Ctrl+Y compra de novo
  const past = useRef([]);
  const next = useRef([]);
  useEffect(() => {
    const on = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || !/^[zy]$/i.test(e.key || "")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const again = e.shiftKey || /y/i.test(e.key);
      const [from, to] = again ? [next, past] : [past, next];
      const id = from.current.pop();
      if (!id || !update((g) => (again ? buyUpgrade : undoUpgrade)(g, id)).ok) return;
      to.current.push(id);
      sfx.play("tick");
      setMsg("");
    };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, [update]);
  const buy = (id) => {
    const r = update((g) => buyUpgrade(g, id));
    if (r.ok) {
      past.current.push(id);
      next.current = [];
    }
    sfx.play(r.ok ? "success" : "fail");
    setMsg(r.ok ? "" : tx(r.msg || ""));
  };
  const tier = h.tier;
  const pick = (n) => {
    update((g) => setTier(g, n));
    sfx.play("tick");
  };
  return (
    <Win
      title={tx("Caçada na mata")}
      kind="shop hunt-camp"
      onClose={onClose}
      lead={
        <span className="hunt-purse">
          {HUNT_ESSENCE_IDS.map((id) => (
            <span key={id} title={tx(HUNT_ESSENCES[id].name)}>
              <EssenceGem id={id} /> {h.ess[id]}
            </span>
          ))}
        </span>
      }
    >
      <p className="pw-paper hunt-story">{tx("Entre com a lamparina acesa, derrube os guardiões da mata e junte essências. A cada nível, escolha 1 de 3 poderes, que valem só naquela caçada. No fundo da mata dorme a Galhada, a Velha.")}</p>
      <div className="hunt-ups">
        {UPGRADE_IDS.map((id) => {
          const n = upLevel(h, id);
          const cost = upCost(h, id);
          const U = UPGRADES[id];
          const poor = cost && Object.entries(cost).some(([e, k]) => h.ess[e] < k);
          return (
            <div key={id} className="hunt-up pw-paper">
              <span className="hunt-up-icon"><Icon id={id} /></span>
              <div>
                <b>{tx(U.name)}</b>
                <small>{tx(U.desc)}</small>
                <span className="hunt-pips" aria-label={`${n}/${UP_MAX}`}>
                  {Array.from({ length: UP_MAX }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}
                  <em>{n ? U.show(U.gives(n)) : ""}{cost ? ` → ${U.show(U.gives(n + 1))}` : ""}</em>
                </span>
              </div>
              <button type="button" className={`pw-bt ${cost && !poor ? "go" : ""}`} disabled={!cost || poor} onClick={() => buy(id)} aria-label={`${tx("Melhorar")}: ${tx(U.name)}`}>
                {cost ? Object.entries(cost).map(([e, k]) => <span key={e}><EssenceGem id={e} /> {k}</span>) : tx("Máximo")}
              </button>
            </div>
          );
        })}
      </div>
      <p className="hunt-msg" role="status">{msg}</p>
      <div className="hunt-foot">
        <span className="hunt-tier">
          <button type="button" className="pw-bt" disabled={tier <= 1} onClick={() => pick(tier - 1)} aria-label={tx("Mata mais rasa")}>−</button>
          <b title={tx("Cada vitória abre uma mata mais funda: inimigos mais fortes e mais essências")}>{tx("Profundidade")} {tier}</b>
          <button type="button" className="pw-bt" disabled={tier >= topTier(h)} onClick={() => pick(tier + 1)} aria-label={tx("Mata mais funda")}>+</button>
        </span>
        <button type="button" className="pw-bt go hunt-go" onClick={onStart}>{tx("Entrar na mata")} <kbd>1</kbd></button>
      </div>
    </Win>
  );
}

/** Teclado da caçada: `fn` devolve true quando usou a tecla. */
function useKeys(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const on = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".modal-backdrop, .ui-dialog-backdrop")) return;
      if (e.repeat ? /^(Digit|Numpad)\d$|^Space$|^Escape$|^Enter$/.test(e.code) : ref.current(e)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, []);
}
const WalkKeys = () => <kbd>{isPadOn() ? tx("Analógico") : ["up", "left", "down", "right"].map((id) => tx(nameOf(id))).join(" ")}</kbd>;
const MOVE = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const numberOf = (e) => +(/^(?:Digit|Numpad)(\d)$/.exec(e.code || "") || [])[1] || 0;

/* ---------- a caçada ---------- */
function Run({ hero, garden, update, perks, weapon, season, night, icon, onEnd, onBag, busy, giveRef, fairy }) {
  const root = useRef(null);
  const back = useRef(null);
  const front = useRef(null);
  const text = useRef(null);
  const mini = useRef(null);
  const heroEl = useRef(null);
  const game = useRef(null);
  const keys = useRef(new Set());
  const [load, setLoad] = useState(0);
  const [pose, setPose] = useState(null);
  const [flip, setFlip] = useState(false);
  const [hud, setHud] = useState(null);
  const [cards, setCards] = useState(null);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(null);
  const jabu = useRef(null);
  const jabuFx = useRef([]); // nuvenzinhas e apito, para a tela desenhar
  const [note, setNote] = useState(null);
  const hop = useRef(newHop());
  const live = useRef({});
  live.current = { perks, fairy };
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const gardenRef = useRef(garden);
  gardenRef.current = garden;
  const best = STARS.find((s) => countItem(garden, potionItem(POTION, s)) > 0);
  const potions = STARS.reduce((n, s) => n + countItem(garden, potionItem(POTION, s)), 0);

  // guarda as essências uma vez só, aconteça o que acontecer (fechar o app no meio também guarda)
  const bank = useCallback((why) => {
    const S = game.current;
    if (!S || !S.fight || S.banked) return;
    S.banked = true;
    S.over = S.over || why;
    const before = topTier(gardenRef.current.hunt);
    S.opened = topTier(update((g) => bankHunt(g, S)).g.hunt) > before;
  }, [update]);
  useEffect(() => {
    const leave = () => bank("saiu");
    window.addEventListener("beforeunload", leave);
    return () => {
      window.removeEventListener("beforeunload", leave);
      leave();
    };
  }, [bank]);

  const choose = (i) => {
    const S = game.current;
    if (!S || !S.cards || performance.now() - S.cardsAt < 350) return;
    if (!takeCard(S, i)) return;
    sfx.play("magic");
    setCards(null);
  };
  useEffect(() => {
    if (!note) return undefined;
    const t = setTimeout(() => setNote(null), 5200);
    return () => clearTimeout(t);
  }, [note]);
  /** Dá uma jabuticaba para o Jabu (se der, devolve true). */
  const giveBerry = (id = berryOf(gardenRef.current)) => {
    const S = game.current;
    const J = jabu.current;
    if (!S || !J || !id || countItem(gardenRef.current, id) < 1 || !feed(J, S.hero)) return false;
    update((g) => removeItem(g, id, 1));
    jabuFx.current.push(isStar(id) ? "fruta-estrela" : "fruta");
    return true;
  };
  // pelo inventário
  useEffect(() => {
    if (!giveRef) return undefined;
    giveRef.current = (id) => {
      if (giveBerry(id)) return;
      sfx.play("fail");
      setNote({ id: BERRY, text: "Chegue perto do Jabu, com ele em pé, para dar a jabuticaba" });
    };
    return () => (giveRef.current = null);
  });
  useEffect(() => {
    if (busy) {
      keys.current.clear();
      hop.current.held = false;
    }
  }, [busy]);
  /** 1 = subir ou descer · 3 = jabuticaba (perto dele) ou apito · 4 = voar ou pousar; a pé, pular */
  const beast = (n) => {
    const S = game.current;
    const J = jabu.current;
    if (!S || pausedRef.current) return;
    if (n === 4 && !(J && J.rider)) return void pressHop(hop.current);
    if (!J) return;
    const p = S.hero;
    if (n === 1) {
      if (J.rider ? leave(J, p, S.map) : ride(J, p)) sfx.play(J.rider ? "rustle" : "drop");
    } else if (n === 4) {
      if (fly(J, S.map) && J.st === "decolando") sfx.play("swing");
    } else if (n === 3) {
      // de boca cheia, ele nem ouve
      if (J.rider || (canRide(J, p) && berryOf(gardenRef.current) && (giveBerry() || true)) || !hasWhistle(gardenRef.current)) return;
      sfx.play("whistle");
      jabuFx.current.push("apito");
      call(J, p, S.map);
    }
  };
  const act = (n) => {
    if (!FIGHT) return void beast(n);
    const S = game.current;
    if (!S || !S.fight || S.over || S.cards || pausedRef.current) return;
    if (n === 7) {
      const G = gardenRef.current;
      const s = STARS.find((k) => countItem(G, potionItem(POTION, k)) > 0);
      if (s && cast(S, 7, healOf(POTION, s))) update((g) => removeItem(g, potionItem(POTION, s), 1));
      return;
    }
    cast(S, n);
  };
  useKeys((e) => {
    const n = numberOf(e);
    if (over || busy) return false;
    if (e.key === "Escape") {
      if (!cards) setPaused((v) => !v);
      return true;
    }
    if (cards) {
      if (n >= 1 && n <= 3) choose(n - 1);
      return true;
    }
    if (paused) return Boolean(n);
    if (n === 8 && !FIGHT) {
      if (load >= 1) onBag();
      return true;
    }
    if (MOVE[e.code]) {
      keys.current.add(e.code);
      return true;
    }
    if (n === 1 || n === 2) {
      keys.current.add(n);
      act(n);
      return true;
    }
    if (n >= 3 && n <= 7) {
      act(n);
      return true;
    }
    if (e.code === "Space" || (e.code === "Backspace" && !FIGHT)) {
      act(4);
      return true;
    }
    return n > 0 || /^Numpad/.test(e.code || "");
  });
  useEffect(() => {
    const up = (e) => {
      keys.current.delete(e.code);
      if (e.code === "Space" || e.code === "Backspace") hop.current.held = false;
      const n = numberOf(e);
      if (n) keys.current.delete(n);
    };
    const lost = () => {
      keys.current.clear();
      hop.current.held = false;
      if (FIGHT && game.current && !game.current.over) setPaused(true);
    };
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", lost);
    return () => {
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", lost);
    };
  }, []);
  useEffect(() => {
    if (paused || cards) {
      keys.current.clear();
      hop.current.held = false;
    }
  }, [paused, cards]);

  // o que não muda no meio da caçada
  const setup = useRef({ perks, weapon, season, night, hunt: garden.hunt });
  useEffect(() => {
    let alive = true;
    let raf = 0;
    const o = setup.current;
    const view = { s: 2, w: 700, h: VIEW_H, dpr: 1 };
    const fit = () => {
      const r = root.current.getBoundingClientRect();
      if (!r.width || !r.height) return;
      view.s = Math.max(r.height / VIEW_H, r.width / 900);
      view.w = Math.ceil(r.width / view.s);
      view.h = Math.ceil(r.height / view.s);
      view.dpr = Math.min(2, window.devicePixelRatio || 1);
      [back.current, front.current].forEach((c) => {
        c.width = view.w;
        c.height = view.h;
        c.style.width = `${view.w * view.s}px`;
        c.style.height = `${view.h * view.s}px`;
      });
      text.current.width = Math.round(r.width * view.dpr);
      text.current.height = Math.round(r.height * view.dpr);
      root.current.style.setProperty("--pw-s", String(view.s));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(root.current);
    fit();

    (async () => {
      const S = newHunt({ fight: FIGHT, perks: o.perks, hunt: o.hunt, arm: o.weapon === "sword" || o.weapon === "pick" ? "corte" : "tiro", tier: cleanHunt(o.hunt).tier, seed: Math.floor(Math.random() * 1e9) + 1 });
      let breath = performance.now();
      const rest = (k) => {
        if (!alive) return false;
        if (performance.now() - breath < 24) return true;
        return new Promise((ok) => setTimeout(() => {
          breath = performance.now();
          if (alive) setLoad(k);
          ok(alive);
        }, 0));
      };
      const art = FIGHT ? 0.5 : 0; // parte da espera que é dos mobs
      for (let i = 0; FIGHT && i < MOB_POSES.length; i++) {
        mobArt(...MOB_POSES[i]);
        if ((await rest(((i + 1) / MOB_POSES.length) * art)) === false) return;
      }
      const beastArt = FIGHT ? null : loadJabu();
      const land = await paintForest(S.map, o.season, (k) => rest(art + k * (1 - art)));
      const jabuArt = await beastArt;
      if (!land || !alive) return void freeJabu(jabuArt);
      S.jabuArt = jabuArt;
      jabu.current = jabuArt ? newJabu(S.map) : null;
      game.current = S;
      setLoad(1);
      run(S, land);
    })();

    function run(S, land) {
      const fx = []; // faíscas e folhas
      const hearts = []; // corações do Jabu
      const marks = []; // desenhos rápidos: corte, raízes, quem caiu
      const nums = [];
      const heard = {};
      const small = miniMap(S.map);
      const fog = document.createElement("canvas");
      fog.width = small.width;
      fog.height = small.height;
      const fogG = fog.getContext("2d");
      fogG.fillStyle = "#120d18";
      fogG.fillRect(0, 0, fog.width, fog.height);
      fogG.globalCompositeOperation = "destination-out";
      const dark = document.createElement("canvas");
      const cam = { x: S.hero.x, y: S.hero.y };
      let last = performance.now();
      let hudAt = 0;
      let stop = 0; // pausa curtinha no golpe forte
      let quake = 0;
      let lastPose = null;
      let lastFace = 1;
      let shownPlace = -1;
      const sound = (name, gap = 70) => {
        const now = performance.now();
        if (now - (heard[name] || 0) < gap) return;
        heard[name] = now;
        sfx.play(name);
      };
      const spark = (x, y, n, cols, v = 60, life = 0.5, up = 20) => {
        for (let i = 0; i < n && fx.length < 320; i++) {
          const a = Math.random() * 6.28;
          const k = v * (0.3 + Math.random() * 0.7);
          fx.push({ x, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k * 0.7 - up, t: 0, life: life * (0.6 + Math.random() * 0.6), c: cols[Math.floor(Math.random() * cols.length)], r: Math.random() < 0.4 ? 2 : 1 });
        }
      };
      const num = (x, y, s, c, size = 11) => nums.push({ x: x + (Math.random() - 0.5) * 14, y, s, c, size, t: 0 });
      const LEAF = { boi: ["#3a7a45", "#226650", "#5f4644"], cernudo: ["#67a54a", "#3a7a45", "#184a45"], corca: ["#dd7fb4", "#b04a93", "#226650"], galhada: ["#67a54a", "#a9d45f", "#5fe8e0"] };
      const tall = (kind) => (kind === "galhada" ? 90 : 70);
      const on = {
        hit: (e) => {
          num(e.x, e.y - tall(e.kind), String(e.n), e.crit ? "#ffd34d" : "#ffffff", e.crit ? 17 : 11);
          if (e.crit) {
            num(e.x, e.y - tall(e.kind) - 14, tx("Crítico!"), "#ff9a5a", 9);
            stop = Math.max(stop, 0.045);
          }
          spark(e.x, e.y - 34, e.crit ? 14 : 7, ["#ffffff", "#ffe9a8", ...LEAF[e.kind]], 90, 0.35);
          sound("chop", 60);
        },
        dead: (e) => {
          marks.push({ kind: "gone", m: { kind: e.kind, face: e.face, id: 1, st: "walk", hit: 9 }, x: e.x, y: e.y, t: 0, life: 0.55 });
          for (let i = 0; i < 5; i++) spark(e.x + (Math.random() - 0.5) * 50, e.y - 20 - i * 24, 9, LEAF[e.kind], 70, 1, 30);
          stop = Math.max(stop, 0.05);
          sound(e.kind === "galhada" ? "boom" : "fall", 90);
          if (e.kind === "galhada") quake = 0.9;
        },
        hurt: (e) => {
          num(e.x, e.y - 50, `-${e.n}`, "#ff6a5a", 14);
          quake = Math.max(quake, 0.25);
          sound("crack");
        },
        block: () => sound("clink"),
        heal: (e) => num(e.x, e.y - 52, `+${e.n}`, "#8ee05a", 12),
        mend: (e) => {
          num(e.x, e.y - 80, `+${e.n}`, "#ffc043", 12);
          spark(e.x, e.y - 50, 16, ["#ffc043", "#fffbd6"], 40, 0.8, 34);
          sound("grow");
        },
        melee: (e) => {
          marks.push({ kind: "moon", a: e.a, t: 0, life: 0.17 });
          playAction(heroEl.current, o.weapon === "sword" ? "slash" : "chop");
          sound("swing");
        },
        shoot: () => {
          playAction(heroEl.current, S.arm === "corte" ? "slash" : o.weapon === "arrow" ? "bow" : "cast");
          sound(o.weapon === "arrow" ? "bow" : o.weapon === "leaves" ? "leaves" : S.arm === "corte" ? "swing" : "spell");
        },
        roots: (e) => {
          marks.push({ kind: "roots", x: e.x, y: e.y, r: e.r, t: 0, life: 0.9 });
          spark(e.x, e.y, 22, ["#8a5a3e", "#5e3b35", "#67a54a"], 90, 0.6);
          playAction(heroEl.current, "cast");
          quake = Math.max(quake, 0.18);
          sound("dig");
          sound("branch");
        },
        dash: (e) => {
          spark(e.x, e.y - 4, 14, ["#d9c7a0", "#b7a27c", "#ffffff"], 60, 0.4, 6);
          sound("rustle");
        },
        shield: () => sound("save"),
        orb: (e) => {
          marks.push({ kind: "ring", x: e.x, y: e.y, r: 190, t: 0, life: 0.5, c: "#d070f0" });
          spark(e.x, e.y - 20, 40, ["#f07af0", "#fff0ff", "#8d49b4"], 200, 0.7, 0);
          quake = Math.max(quake, 0.35);
          sound("magic");
          sound("boom");
        },
        blast: (e) => {
          if (e.r > 150) return;
          marks.push({ kind: "ring", x: e.x, y: e.y, r: e.r, t: 0, life: 0.32, c: "#ffc043" });
          spark(e.x, e.y - 8, 18, ["#ffc043", "#fffbd6", "#e0621c"], 120, 0.45);
          sound("boom", 120);
        },
        pop: (e) => {
          spark(e.x, e.y - 18, 8, (TINT[e.kind] || TINT.orbe).slice(1), 60, 0.3);
          sound("pop");
        },
        cast: (e) => sound(e.fire ? "swing" : "spell", 120),
        roar: () => sound("fall", 300),
        slam: (e) => {
          if (e.kind === "raiz") marks.push({ kind: "roots", x: e.x, y: e.y, r: e.r, t: 0, life: 0.7, foe: true });
          spark(e.x, e.y, 14, ["#8a5a3e", "#d9c7a0", "#5e3b35"], 90, 0.5);
          quake = Math.max(quake, e.kind === "raiz" ? 0.12 : 0.22);
          sound(e.kind === "raiz" ? "dig" : "crack", 90);
        },
        wood: (e) => spark(e.x, e.y - 16, 6, LEAF.boi, 50, 0.4),
        gem: (e) => {
          spark(e.x, e.y - 20, 4, [HUNT_ESSENCES[e.e].color, "#ffffff"], 40, 0.35);
          sound("coin", 60);
        },
        level: () => sound("success"),
        reborn: (e) => {
          spark(e.x, e.y - 20, 40, ["#8ee05a", "#f4ffe0"], 130, 0.9, 40);
          sound("grow");
        },
        boss: () => {
          quake = 0.8;
          sound("fall");
        }
      };

      const draw = (t, dt) => {
        const { w, h } = view;
        const g = back.current.getContext("2d");
        const f = front.current.getContext("2d");
        g.imageSmoothingEnabled = f.imageSmoothingEnabled = false;
        const p = S.hero;
        const J = jabu.current;
        const riding = Boolean(J && J.rider);
        const up = riding ? J.alt : 0;
        const ease = 1 - Math.exp(-dt * (riding ? 4 : 7));
        cam.x += (p.x + p.dir.x * (up ? 60 : 26) - cam.x) * ease;
        cam.y += (p.y - (riding ? 86 + up * 0.9 : 46) + p.dir.y * (up ? 34 : 18) - cam.y) * ease;
        const jolt = quake > 0 ? Math.min(4, quake * 9) : 0;
        const cx = Math.round(clamp(cam.x - w / 2, 0, MAP_W - w) + (jolt ? (Math.random() - 0.5) * jolt : 0));
        const cy = Math.round(clamp(cam.y - h / 2, 0, MAP_H - h) + (jolt ? (Math.random() - 0.5) * jolt : 0));
        g.drawImage(land.c, cx, cy, w, h, 0, 0, w, h);
        f.clearRect(0, 0, w, h);
        const seen = (x, y, r) => x > cx - r && x < cx + w + r && y > cy - r && y < cy + h + r * 2;

        // avisos vermelhos no chão, enchendo até bater
        for (const z of S.zones) {
          if (z.done || !seen(z.x, z.y, z.r)) continue;
          const k = z.t / z.life;
          const X = z.x - cx;
          const Y = z.y - cy;
          oval(g, X, Y, z.r + 2, (z.r + 2) / 1.9, "rgba(255, 176, 154, 0.85)");
          oval(g, X, Y, z.r, z.r / 1.9, "rgba(150, 26, 30, 0.75)");
          oval(g, X, Y, z.r * k, (z.r * k) / 1.9, "rgba(240, 70, 50, 0.85)");
        }
        // caminho da investida
        for (const m of S.mobs) if (m.st === "aim") {
          const n = m.boss ? 300 : 230;
          for (let i = 20; i < n; i += 14) {
            const X = m.x + m.go.x * i - cx;
            const Y = m.y + m.go.y * i - cy;
            oval(g, X, Y, m.boss ? 20 : 13, m.boss ? 9 : 6, `rgba(224, 54, 42, ${(0.55 - (i / n) * 0.3).toFixed(2)})`);
          }
        }
        // sombras e o anel de quem está na mira
        for (const m of S.mobs) if (seen(m.x, m.y, 90)) oval(g, m.x - cx, m.y - cy, m.r * 1.9, m.r * 0.55, "rgba(14, 16, 36, 0.36)");
        if (!riding) oval(g, p.x - cx, p.y - cy, 13 - hop.current.z * 0.06, 4, "rgba(14, 16, 36, 0.36)");
        const jabuSeen = J && seen(J.x, J.y - J.alt, 190);
        if (jabuSeen) oval(g, J.x - cx, J.y - cy - 2, 88 - J.alt * 0.3, 10 - J.alt * 0.03, "rgba(14, 16, 36, 0.32)");
        if (S.target) {
          const T = S.target;
          const R = T.r * 1.9 + 6;
          for (let i = 0; i < 84; i++) {
            if (i % 21 > 13) continue;
            const a = (i / 84) * Math.PI * 2 + t * 0.7;
            box(g, T.x - cx + Math.cos(a) * R - 1, T.y - cy + Math.sin(a) * R * 0.34 - 1, 3, 3, "#17101f");
          }
          for (let i = 0; i < 84; i++) {
            if (i % 21 > 13) continue;
            const a = (i / 84) * Math.PI * 2 + t * 0.7;
            box(g, T.x - cx + Math.cos(a) * R, T.y - cy + Math.sin(a) * R * 0.34, 2, 1, "#ffd34d");
          }
        }

        // quem tem altura: de cima para baixo, com as árvores que tapam cada um
        const list = [];
        const boxes = [];
        const shape = (x, y, hw, tallness) => {
          let b = [Math.floor(x - hw), Math.floor(y - tallness), Math.ceil(x + hw), Math.ceil(y + 12), y];
          // caixas que se encostam viram uma só: cada pedaço da tela é refeito uma vez
          for (let i = boxes.length - 1; i >= 0; i--) {
            const o = boxes[i];
            if (o[0] >= b[2] || o[2] <= b[0] || o[1] >= b[3] || o[3] <= b[1]) continue;
            b = [Math.min(o[0], b[0]), Math.min(o[1], b[1]), Math.max(o[2], b[2]), Math.max(o[3], b[3]), Math.min(o[4], b[4])];
            boxes.splice(i, 1);
            i = boxes.length;
          }
          boxes.push(b);
        };
        // no ar ele passa por cima de tudo: não tem árvore na frente
        const flying = Boolean(J && J.alt > 0);
        if (!riding) shape(p.x, p.y, 28, 58 + hop.current.z);
        if (jabuSeen && !flying) {
          shape(J.x, J.y, 170, 240);
          const hides = !riding && J.y > p.y && J.y - p.y < 170 && Math.abs(J.x - p.x) < 105;
          list.push([J.y, (q) => drawJabu(q, S.jabuArt, J, J.x - cx, J.y - cy, { alpha: hides ? 0.55 : 1 }), J.x]);
          if (riding) list.push([J.y + 0.01, (q) => drawJabu(q, S.jabuArt, J, J.x - cx, J.y - cy, { front: true }), J.x]);
        }
        for (const m of S.mobs) {
          if (!seen(m.x, m.y, 190)) continue;
          const wide = m.kind === "boi" ? 160 : m.kind === "galhada" ? 122 : 88;
          shape(m.x, m.y, wide, m.kind === "boi" ? 230 : 200);
          // na frente do personagem: fica meio transparente para não esconder ele
          const hides = m.y > p.y && m.y - p.y < 150 && Math.abs(m.x - p.x) < 70;
          list.push([m.y, (q) => {
            const { A, flip: fl } = drawMob(q, m, m.x - cx, m.y - cy + 2, t, { alpha: hides ? 0.5 : 1, k: m.boss ? 1 : clamp(m.born / 0.5, 0, 1) });
            q.save();
            q.globalCompositeOperation = "lighter";
            q.globalAlpha = (o.night ? 0.8 : 0.45) * (hides ? 0.5 : 1);
            A.lights.forEach(([a, b, r, c]) => glow(q, m.x - cx + (fl ? -1 : 1) * (a - A.ax), m.y - cy + 2 - A.c.height + b, r * (m.st === "walk" ? 1 : 1.5), c));
            q.restore();
            if (m.root > 0) spikes(q, m.x - cx, m.y - cy + 4, 34, clamp(1 - m.root / 3, 0.25, 0.69));
            if (!m.boss && m.hp < m.max) {
              const Y = m.y - cy - (m.kind === "corca" ? 196 : 172);
              const X = m.x - cx - 20;
              box(q, X - 1, Y - 1, 42, 5, "#17101f");
              box(q, X, Y, 40, 3, "#4d1238");
              box(q, X, Y, (40 * m.hp) / m.max, 3, "#e5694a");
              box(q, X, Y, (40 * m.hp) / m.max, 1, "#ffb06a");
            }
          }, m.x]);
        }
        marks.forEach((q) => {
          const k = q.t / q.life;
          if (q.kind === "gone") {
            shape(q.x, q.y, 100, 200);
            list.push([q.y, (c) => drawMob(c, q.m, q.x - cx, q.y - cy + 2, t, { alpha: 1 - k, k: 1 - k * 0.6 }), q.x]);
          } else if (q.kind === "roots") {
            shape(q.x, q.y, q.r + 10, 60);
            list.push([q.y + 2, (c) => spikes(c, q.x - cx, q.y - cy, q.r, k), q.x]);
          }
        });
        list.sort((a, b) => a[0] - b[0]);
        for (const [x0, y0, x1, y1, from] of boxes) {
          const trees = treesIn(land.trees, x0, y0, x1, y1, from);
          const mine = list.filter((q) => q[2] > x0 && q[2] < x1 && q[0] > y0 && q[0] < y1);
          [g, f].forEach((c, layer) => {
            c.save();
            c.beginPath();
            c.rect(x0 - cx, y0 - cy, x1 - x0, y1 - y0);
            c.clip();
            let i = 0;
            const treesTo = (y) => {
              for (; i < trees.length && trees[i][0] <= y; i++) if (trees[i][0] > p.y === Boolean(layer)) drawTree(c, trees[i], cx, cy);
            };
            for (const [y, fn] of mine) {
              treesTo(y);
              if (y > p.y === Boolean(layer)) fn(c);
            }
            treesTo(Infinity);
            c.restore();
          });
        }

        if (jabuSeen && flying) {
          drawJabu(riding ? g : f, S.jabuArt, J, J.x - cx, J.y - J.alt - cy);
          if (riding) drawJabu(f, S.jabuArt, J, J.x - cx, J.y - J.alt - cy, { front: true });
        }

        // essências, tiros, brilhos: por cima
        for (const q of S.gems) if (seen(q.x, q.y, 10)) {
          if (q.t > 62 && Math.floor(q.t * 6) % 2) continue;
          const c = q.y > p.y ? f : g;
          oval(c, q.x - cx, q.y - cy + 1, 4, 1.5, "rgba(14, 16, 36, 0.3)");
          gem(c, q.x - cx, q.y - cy - Math.abs(Math.sin(t * 3 + q.x)) * 3 - (q.t < 0.35 ? Math.sin((q.t / 0.35) * Math.PI) * 16 : 0), q.e);
        }
        // cura do Cernudo: fio de luz até o amigo
        for (const m of S.mobs) if (m.st === "mend") for (let i = 0; i < 14; i++) {
          const k = (i / 14 + t * 1.2) % 1;
          dot(f, m.x + (m.on.x - m.x) * k - cx, m.y - 120 + (m.on.y - 70 - m.y + 120) * k - Math.sin(k * Math.PI) * 26 - cy, 1 + (i % 3) * 0.6, i % 2 ? "#ffc043" : "#fffbd6");
        }
        for (const q of S.foes) if (seen(q.x, q.y, 12)) {
          const C = TINT[q.kind];
          const X = q.x - cx;
          const Y = q.y - cy - 18;
          oval(g, X, Y + 18, 5, 2, "rgba(14, 16, 36, 0.32)");
          if (q.kind === "fogo") bolt(f, X, Y, Math.atan2(q.vy, q.vx), C, 6, 5);
          else {
            const r = q.kind === "orbe" ? 6 : 4.6;
            dot(f, X, Y, r + 1, "#17101f");
            dot(f, X, Y, r, C[0]);
            dot(f, X, Y, r * 0.66, C[1]);
            dot(f, X, Y, r * 0.34, C[2]);
          }
        }
        for (const q of S.shots) if (seen(q.x, q.y, 12)) {
          const X = q.x - cx;
          const Y = q.y - cy - (q.fly ? 24 : 20);
          if (q.cut) moon(f, X - Math.cos(q.a) * 16, Y - Math.sin(q.a) * 16, q.a, 20, 1.1 - q.t);
          else if (q.fly) bolt(f, X, Y, q.a, TINT.fly, 3, 2.4);
          else if (o.weapon === "arrow") arrow(f, X, Y, q.a);
          else bolt(f, X, Y, q.a, TINT[o.weapon] || TINT.spell, 6, q.child ? 3 : 4);
        }
        S.flies.forEach((q) => {
          if (q.x === undefined) return;
          dot(f, q.x - cx, q.y - cy - 24, 2.4, "#e0621c");
          dot(f, q.x - cx, q.y - cy - 24, 1.2, "#fffbd6");
        });
        for (const q of marks) {
          const k = q.t / q.life;
          if (q.kind === "berry") {
            // a jabuticaba vai da mão até a boca dele
            const X = q.x + (q.bx - q.x) * k - cx;
            const Y = q.y + (q.by - q.y) * k - Math.sin(k * Math.PI) * 26 - cy;
            dot(f, X, Y, 4, "#17101f");
            dot(f, X, Y, 3, "#4a2560");
            box(f, X - 2, Y - 2, 2, 1, "#c9a4e6");
          } else if (q.kind === "moon") moon(f, p.x - cx, p.y - cy - 20, q.a + (k - 0.5) * 1.5, 46, 1.5 * (1 - k * 0.5));
          else if (q.kind === "ring") for (let i = 0; i < 90; i++) {
            const a = (i / 90) * Math.PI * 2;
            const R = q.r * (1 - (1 - k) ** 2);
            box(f, q.x - cx + Math.cos(a) * R, q.y - cy + (Math.sin(a) * R) / 1.4, 3, 2, i % 3 ? q.c : "#ffffff");
          }
        }
        if (p.shield > 0) {
          const X = p.x - cx;
          const Y = p.y - cy - 22;
          const fade = p.shieldT < 1 && Math.floor(t * 8) % 2 ? 0.3 : 1;
          f.globalAlpha = fade * 0.22;
          oval(f, X, Y, 27, 31, "#a9d45f");
          f.globalAlpha = fade;
          for (let i = 0; i < 70; i++) {
            const a = (i / 70) * Math.PI * 2;
            box(f, X + Math.cos(a) * 27, Y + Math.sin(a) * 31, 2, 2, (i + Math.floor(t * 20)) % 9 < 2 ? "#ffffff" : "#8ee05a");
          }
          f.globalAlpha = 1;
        }
        for (const q of fx) box(f, q.x - cx, q.y - cy, q.r, q.r, q.c);
        for (const q of hearts) {
          if (q.t < 0) continue;
          const k = q.t / q.life;
          f.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
          heart(f, q.x + Math.sin(q.t * 3.2 + q.w) * 6 - cx, q.y - q.t * q.v - cy, k < 0.08 ? 1 : q.k, q.C);
        }
        f.globalAlpha = 1;

        // escuridão: de noite e quando a lamparina vai acabando
        const low = S.won ? 0 : clamp(1 - S.lamp / 35, 0, 1);
        const shade = (o.night ? 0.56 : 0) + low * (o.night ? 0.3 : 0.6);
        if (shade > 0.02) {
          if (dark.width !== w || dark.height !== h) {
            dark.width = w;
            dark.height = h;
          }
          const d = dark.getContext("2d");
          d.globalCompositeOperation = "source-over";
          d.clearRect(0, 0, w, h);
          d.fillStyle = `rgba(9, 12, 44, ${shade.toFixed(3)})`;
          d.fillRect(0, 0, w, h);
          d.globalCompositeOperation = "destination-out";
          const hole = (x, y, r) => { for (let i = 0; i < 3; i++) glow(d, x, y, r * (1 - i * 0.12), "#ffffff"); };
          hole(p.x - cx, p.y - cy - (riding ? 95 + up : 20), (190 - low * 70 + (riding ? 70 : 0)) * (1 + Math.sin(t * 9) * 0.012));
          if (jabuSeen && !riding) hole(J.x - cx + J.face * 20, J.y - J.alt - cy - 95, 150);
          for (const m of S.mobs) if (m.st !== "sleep" && seen(m.x, m.y, 100)) hole(m.x - cx, m.y - cy - 80, 90);
          for (const q of S.foes) hole(q.x - cx, q.y - cy - 18, 26);
          for (const q of S.shots) hole(q.x - cx, q.y - cy - 20, 24);
          f.drawImage(dark, 0, 0);
        }
        f.save();
        f.globalCompositeOperation = "lighter";
        f.globalAlpha = o.night ? 0.75 : 0.4;
        for (const q of S.foes) glow(f, q.x - cx, q.y - cy - 18, 17, TINT[q.kind][1]);
        for (const q of S.shots) glow(f, q.x - cx, q.y - cy - 20, 20, q.fly ? "#ffc043" : (TINT[o.weapon] || TINT.spell)[1]);
        for (const q of S.gems) if (seen(q.x, q.y, 10)) glow(f, q.x - cx, q.y - cy - 6, 9, HUNT_ESSENCES[q.e].color);
        S.flies.forEach((q) => q.x !== undefined && glow(f, q.x - cx, q.y - cy - 24, 13, "#ffc043"));
        f.restore();
        // vermelho nas beiradas ao apanhar ou com pouca vida
        const pain = Math.max(0, 1 - p.hurt / 0.35) * 0.5 + (p.hp < p.max * 0.25 ? 0.16 + Math.sin(t * 5) * 0.06 : 0);
        if (pain > 0.01) for (let i = 0; i < 5; i++) {
          f.fillStyle = `rgba(190, 20, 24, ${(pain * (1 - i / 5) * 0.8).toFixed(3)})`;
          const b = 7;
          f.fillRect(i * b, 0, b, h);
          f.fillRect(w - (i + 1) * b, 0, b, h);
          f.fillRect(0, i * b, w, b);
          f.fillRect(0, h - (i + 1) * b, w, b);
        }

        // personagem
        const el = heroEl.current;
        if (el) {
          const seat = riding ? seatOf(J) : null;
          el.style.transform = seat
            ? `translate(${((p.x + seat.x - cx) * view.s).toFixed(1)}px, ${((p.y - up + seat.y - cy) * view.s).toFixed(1)}px) scale(${IN_SEAT})`
            : `translate(${((p.x - cx) * view.s).toFixed(1)}px, ${((p.y - hop.current.z - cy) * view.s).toFixed(1)}px)`;
          el.style.opacity = p.dash > 0 ? "0.55" : p.safe > 0 && p.hurt < 0.45 && Math.floor(t * 16) % 2 ? "0.45" : p.hp <= 0 ? "0.35" : "1";
        }
        const now = !riding && hop.current.z > 0 ? "jump" : p.moving || p.dash > 0 ? "walk" : null;
        if (now !== lastPose) setPose((lastPose = now));
        if (p.face !== lastFace) setFlip((lastFace = p.face) < 0);

        // números: na resolução da tela, para dar para ler
        const n = text.current.getContext("2d");
        const K = view.s * view.dpr;
        n.clearRect(0, 0, text.current.width, text.current.height);
        n.textAlign = "center";
        n.lineJoin = "round";
        for (const q of nums) {
          const k = q.t / 0.8;
          n.globalAlpha = k > 0.6 ? Math.max(0, (1 - k) / 0.4) : 1;
          n.font = `900 ${Math.round(q.size * K * (k < 0.12 ? 0.7 + k * 3.4 : 1.1))}px "Trebuchet MS", sans-serif`;
          n.lineWidth = 2.4 * K;
          n.strokeStyle = "#1d1108";
          const X = (q.x - cx) * K;
          const Y = (q.y - cy - 20 * (1 - (1 - Math.min(1, k)) ** 2)) * K;
          n.strokeText(q.s, X, Y);
          n.fillStyle = q.c;
          n.fillText(q.s, X, Y);
        }
        n.globalAlpha = 1;
      };

      const drawMini = () => {
        const p = S.hero;
        fogG.beginPath();
        fogG.ellipse(p.x / MINI, p.y / MINI, 9, 7, 0, 0, 7);
        fogG.fill();
        const c = mini.current;
        if (!c) return;
        c.width = small.width;
        c.height = small.height;
        const m = c.getContext("2d");
        m.fillStyle = "#1c3324";
        m.fillRect(0, 0, c.width, c.height);
        m.drawImage(small, 0, 0);
        m.drawImage(fog, 0, 0);
        S.mobs.forEach((q) => !q.boss && Math.hypot(q.x - p.x, q.y - p.y) < 420 && box(m, q.x / MINI, q.y / MINI, 1, 1, "#ff5a3c"));
        if (S.fight) {
          box(m, S.map.lair.x / MINI - 1, S.map.lair.y / MINI - 1, 3, 3, "#17101f");
          box(m, S.map.lair.x / MINI - 1, S.map.lair.y / MINI - 1, 2, 2, "#d070f0");
        }
        const J = jabu.current;
        if (J && !J.rider) {
          // uma nuvenzinha no lugar do Jabu
          const X = Math.round(J.x / MINI);
          const Y = Math.round(J.y / MINI);
          box(m, X - 3, Y - 2, 6, 4, "#17101f");
          box(m, X - 1, Y - 2, 2, 1, "#ffffff");
          box(m, X - 2, Y - 1, 4, 2, "#ffffff");
        }
        box(m, p.x / MINI - 1, p.y / MINI - 1, 3, 3, "#17101f");
        box(m, p.x / MINI - 0.5, p.y / MINI - 0.5, 2, 2, "#ffffff");
      };

      const frame = (now) => {
        if (!alive) return;
        raf = requestAnimationFrame(frame);
        const real = Math.min(0.05, (now - last) / 1000);
        last = now;
        const halt = pausedRef.current || document.querySelector(".modal-backdrop, .ui-dialog-backdrop");
        let dt = halt || S.over ? 0 : real;
        if (stop > 0) {
          stop -= real;
          dt = 0;
        }
        if (dt) {
          let x = 0;
          let y = 0;
          const hold = [];
          keys.current.forEach((k) => {
            if (MOVE[k]) {
              x += MOVE[k][0];
              y += MOVE[k][1];
            } else hold.push(k);
          });
          const steps = Math.ceil(dt / 0.02);
          const J = jabu.current;
          const inp = { x: clamp(x, -1, 1), y: clamp(y, -1, 1), hold };
          for (let i = 0; i < steps; i++) {
            if (!J || !J.rider) stepHunt(S, inp, dt / steps);
            if (J) stepJabu(J, S.hero, inp, dt / steps, S.map);
          }
          if (J && J.rider) hop.current = newHop();
          else {
            const s = stepHop(hop.current, dt, live.current.perks, live.current.fairy);
            if (s) sound(s);
          }
          for (const e of J ? J.ev.splice(0) : []) {
            if (e === "pousou") {
              spark(J.x, J.y - 4, 26, CLOUD, 90, 0.6, 12);
              sound("rustle");
            } else if (!hasWhistle(gardenRef.current)) {
              // primeiro encontro: ele dá o apito
              update((g) => giveWhistle(g));
              sound("success");
              setNote({ id: WHISTLE_ID, text: "O Jabu gostou de você! Você ganhou o Apito de nuvem: sopre na mata e ele vem até você" });
            }
          }
          for (const e of jabuFx.current.splice(0)) if (e !== "apito") {
            marks.push({ kind: "berry", star: e === "fruta-estrela", x: S.hero.x + S.hero.face * 12, y: S.hero.y - 26, bx: J.x + J.face * 76, by: J.y - 92, t: 0, life: 0.5 });
            playAction(heroEl.current, "grab");
            sound("pop");
          } else {
            marks.push({ kind: "ring", x: S.hero.x, y: S.hero.y - 30, r: 90, t: 0, life: 0.6, c: "#b4cdea" });
            spark(S.hero.x + S.hero.face * 10, S.hero.y - 34, 12, CLOUD, 50, 0.7, 14);
            playAction(heroEl.current, "cast");
          }
        }
        for (const e of S.ev) if (on[e.type]) on[e.type](e);
        S.ev.length = 0;
        const move = halt || S.cards ? 0 : real;
        quake = Math.max(0, quake - move);
        for (const q of fx) {
          q.t += move;
          q.x += q.vx * move;
          q.y += q.vy * move;
          q.vy += 120 * move;
          q.vx *= 1 - 2 * move;
        }
        for (let i = fx.length - 1; i >= 0; i--) if (fx[i].t > fx[i].life) fx.splice(i, 1);
        for (const L of [marks, nums]) {
          for (const q of L) q.t += move;
          for (let i = L.length - 1; i >= 0; i--) if (L[i].t > (L[i].life || 0.8)) {
            const [q] = L.splice(i, 1);
            if (q.kind !== "berry") continue;
            // comeu: corações subindo em volta da cabeça
            sound("eat");
            sound("grow");
            spark(q.bx, q.by, 12, ["#4a2560", "#8d49b4", "#f3e4ff"], 55, 0.45, 10);
            for (let n = 0; n < (q.star ? 20 : 12); n++) {
              hearts.push({ x: q.bx + (Math.random() - 0.5) * 120, y: q.by - 40 - Math.random() * 26, w: Math.random() * 6, v: 24 + Math.random() * 20, k: Math.random() < 0.55 ? 2 : 3, t: -n * 0.11, life: 1.5 + Math.random() * 0.8, C: q.star && n % 2 ? GOLD_COLS : HEART_COLS });
            }
          }
        }
        for (const q of hearts) q.t += move;
        for (let i = hearts.length - 1; i >= 0; i--) if (hearts[i].t > hearts[i].life) hearts.splice(i, 1);
        draw(now / 1000, real);
        if (S.cards && S.shown !== S.cards) {
          S.shown = S.cards;
          S.cardsAt = performance.now();
          setCards({ level: S.level - S.picks + 1, list: S.cards });
        }
        if (now - hudAt > 110 || S.over) {
          hudAt = now;
          drawMini();
          const p = S.hero;
          const place = placeOf(S.map, p);
          const J = jabu.current;
          if (place !== shownPlace) shownPlace = place;
          setHud({
            hp: p.hp, max: p.max, shield: p.shield, lamp: S.lamp, lampMax: S.lampMax, level: S.level, xp: S.xp / xpNeed(S.level), got: { ...S.got }, place, kills: S.kills,
            cd: { ...S.cd }, boss: S.boss && S.boss.st !== "sleep" && S.boss.hp > 0 ? S.boss.hp / S.boss.max : null, won: S.won, pw: { ...S.pw },
            jabu: J && { up: canRide(J, p), on: J.rider, air: inAir(J), still: J.st !== "decolando" && J.st !== "pousando" }
          });
        }
        if (S.over && !S.told) {
          S.told = true;
          sfx.play(S.over === "vitoria" ? "success" : S.over === "morte" ? "fail" : "close");
          bank(S.over);
          setTimeout(() => alive && setOver({ why: S.over, got: haul(S), kills: S.kills, level: S.level, t: S.t, opened: S.opened }), S.over === "morte" ? 700 : 200);
        }
      };
      raf = requestAnimationFrame(frame);
    }
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      freeJabu(game.current && game.current.jabuArt);
      ro.disconnect();
    };
  }, [bank]);

  const quit = () => {
    const S = game.current;
    setPaused(false);
    if (!FIGHT) return onEnd();
    if (S && !S.over) S.over = "saiu";
  };
  const slots = [
    [1, "golpe", "Golpe de perto"], [2, null, "Ataque da arma"], [3, "raizes", "Raízes"], [4, "esquiva", "Esquiva"], [5, "escudo", "Escudo"], [6, "orbe", "Orbe de luz"], [7, "pocao", "Poção de regeneração"]
  ];
  return (
    <div ref={root} className="pw-hunt" onPointerDown={(e) => e.stopPropagation()}>
      <canvas ref={back} className="pw-canvas" />
      <div ref={heroEl} className="pw-hero">
        <Hero hero={hero} pose={pose} flip={flip} />
      </div>
      <canvas ref={front} className="pw-canvas pw-front" />
      <canvas ref={text} className="hunt-text" />

      {hud && (
        <>
          <div className="hunt-box hunt-mini"><canvas ref={mini} /></div>
          {hud.boss === null && <div key={hud.place} className="hunt-place">{tx(FIGHT || hud.place < 3 ? PLACES[hud.place] : LAIR_QUIET)}</div>}
        </>
      )}
      {hud && !FIGHT && (
        <div className="hunt-acts">
          {hud.jabu && <>
          {hud.jabu.up && <Act k="interact" onClick={() => beast(1)}>{tx("Subir no Jabu")}</Act>}
          {hud.jabu.on && hud.jabu.still && <Act k="jump" onClick={() => beast(4)}>{tx(hud.jabu.air ? "Pousar" : "Voar")}</Act>}
          {hud.jabu.on && !hud.jabu.air && hud.jabu.still && <Act k="interact" onClick={() => beast(1)}>{tx("Descer")}</Act>}
          {!hud.jabu.on && !hud.jabu.up && hasWhistle(garden) && <Act k="use" onClick={() => beast(3)}>{icon(WHISTLE_ID)} {tx("Chamar o Jabu")}</Act>}
          {hud.jabu.up && berryOf(garden) && <Act k="use" onClick={() => beast(3)}>{icon(berryOf(garden))} {tx("Dar jabuticaba")}</Act>}
          </>}
          <Act k="inventory" onClick={onBag}>{tx("Inventário")}</Act>
        </div>
      )}
      {note && <div className="hunt-box hunt-note" role="status">{icon(note.id)} <span>{tx(note.text)}</span></div>}
      {hud && FIGHT && (
        <>
          <div className="hunt-box hunt-stats">
            <div className="hunt-face"><Hero hero={hero} still size={0.62} /></div>
            <div>
              <Bar id="vida" k={hud.hp / hud.max} tone="hp" label={tx("Vida")}>{hud.hp} / {hud.max}{hud.shield > 0 ? ` +${hud.shield}` : ""}</Bar>
              <Bar id="lamparina" k={hud.lamp / hud.lampMax} tone={hud.lamp < 30 && !hud.won ? "oil low" : "oil"} label={tx("Lamparina")}>{clock(hud.lamp)}</Bar>
              <Bar id="sorte" k={hud.xp} tone="xp" label={tx("Nível")}>{tx("Nível")} {hud.level}</Bar>
            </div>
          </div>
          <div className="hunt-box hunt-got">
            {HUNT_ESSENCE_IDS.map((id) => <span key={id} title={tx(HUNT_ESSENCES[id].name)}><EssenceGem id={id} /> {hud.got[id]}</span>)}
          </div>
          <div className="hunt-powers">
            {Object.entries(hud.pw).map(([id, n]) => <span key={id} style={{ color: RARITY[POWERS[id].rare].color }} title={`${tx(POWERS[id].name)}: ${tx(POWERS[id].desc)}`}><Icon id={id} />{n > 1 && <b>{n}</b>}</span>)}
          </div>
          {hud.boss !== null && (
            <div className="hunt-boss">
              <strong>{tx(MOBS.galhada.name)}</strong>
              <div className="hunt-box"><i style={{ width: `${hud.boss * 100}%` }} /></div>
            </div>
          )}
          <div className="hunt-bar">
            {slots.map(([n, id, name]) => {
              const k = clamp(hud.cd[n] / COOLDOWN[n], 0, 1);
              const none = n === 7 && !potions;
              return (
                <button key={n} type="button" tabIndex={-1} className={`hunt-box hunt-slot ${none ? "none" : ""}`} title={tx(name)} aria-label={tx(name)} onClick={() => act(n)}>
                  {n === 2 ? icon("weapon") : n === 7 ? icon(potionItem(POTION, best || 3)) : <Icon id={id} />}
                  {n > 2 && k > 0 && <span className="hunt-cd" style={{ "--k": k }}>{Math.ceil(hud.cd[n])}</span>}
                  {n === 7 && potions > 0 && <em>{potions}</em>}
                  <kbd>{n}</kbd>
                </button>
              );
            })}
          </div>
        </>
      )}
      {load < 1 && (
        <div className="hunt-load">
          <strong>{tx("Entrando na mata")}…</strong>
          <div className="hunt-box"><i style={{ width: `${load * 100}%` }} /></div>
          <small><WalkKeys /> {tx("andar")} · {FIGHT && <><kbd>1</kbd>–<kbd>7</kbd> {tx("atacar")} · </>}<kbd>{isPadOn() ? nameOf("leave") : "Esc"}</kbd> {tx(FIGHT ? "pausar" : "voltar para casa")}</small>
        </div>
      )}
      {cards && (
        <div className="hunt-veil">
          <h2>{tx("Nível")} {cards.level}!</h2>
          <p>{tx("Escolha 1 poder para esta caçada")}</p>
          <div className="hunt-cards">
            {cards.list.map((id, i) => {
              const P = POWERS[id];
              const n = (game.current.pw[id] || 0) + 1;
              return (
                <button key={id} type="button" className="hunt-box hunt-card" style={{ "--rare": RARITY[P.rare].color }} onClick={() => choose(i)}>
                  <b>{tx(P.name)}{n > 1 ? ` ${n}` : ""}</b>
                  <span className="hunt-card-art"><Icon id={id} /></span>
                  <small>{tx(RARITY[P.rare].name)}</small>
                  <span>{tx(P.desc)}</span>
                  <kbd>{i + 1}</kbd>
                </button>
              );
            })}
          </div>
          <p className="hunt-tip">{tx("Aperte 1, 2 ou 3")}</p>
        </div>
      )}
      {paused && !over && !cards && load >= 1 && (
        <div className="hunt-veil" onPointerDown={(e) => e.target === e.currentTarget && setPaused(false)}>
          <div className="hunt-box hunt-sheet">
            <h2>{tx(FIGHT ? "Caçada pausada" : "Passeio na mata")}</h2>
            <ul className="hunt-keys">
              <li><WalkKeys /> {tx("andar")}</li>
              {!FIGHT && <li><kbd>{tx(nameOf("jump"))}</kbd> {tx(jabu.current ? "pular; no Jabu, voar e pousar" : "pular")}</li>}
              {!FIGHT && <li><kbd>{tx(nameOf("inventory"))}</kbd> {tx("inventário")}</li>}
              {!FIGHT && jabu.current && (
                <>
                  <li><kbd>{tx(nameOf("use"))}</kbd> {tx("dar jabuticaba ao Jabu, de perto")}</li>
                  <li><kbd>{tx(nameOf("interact"))}</kbd> {tx("subir no Jabu e descer")}</li>
                  {hasWhistle(garden) && <li><kbd>{tx(nameOf("use"))}</kbd> {tx("apito: chamar o Jabu")}</li>}
                </>
              )}
              {FIGHT && slots.map(([n, , name]) => <li key={n}><kbd>{n}</kbd> {tx(name)}</li>)}
            </ul>
            {FIGHT && <p>{tx("Saindo agora, você guarda todas as essências que juntou.")}</p>}
            <div className="hunt-row">
              <button type="button" className="hunt-btn" onClick={quit}>{tx("Voltar para casa")}</button>
              <button type="button" className="hunt-btn go" autoFocus onClick={() => setPaused(false)}>{tx("Continuar")}</button>
            </div>
          </div>
        </div>
      )}
      {over && <End over={over} onEnd={onEnd} />}
    </div>
  );
}
const Act = ({ k, onClick, children }) => (
  <button type="button" tabIndex={-1} className="hunt-btn" onClick={onClick}>{children} <kbd>{tx(nameOf(k))}</kbd></button>
);
const Bar = ({ id, k, tone, label, children }) => (
  <div className="hunt-line" title={label}>
    <Icon id={id} />
    <span className={`hunt-fill ${tone}`}><i style={{ width: `${clamp(k, 0, 1) * 100}%` }} /><b>{children}</b></span>
  </div>
);
function End({ over, onEnd }) {
  const O = OVER[over.why];
  const at = useRef(performance.now());
  useKeys((e) => {
    // quem ainda estava apertando 1 não pula a tela sem querer
    if (performance.now() - at.current < 600) return true;
    if (e.key === "Escape" || e.key === "Enter" || numberOf(e) === 1) onEnd();
    else return numberOf(e) > 0;
    return true;
  });
  return (
    <div className="hunt-veil">
      <div className={`hunt-box hunt-sheet ${over.why}`}>
        <h2>{tx(O.title)}</h2>
        <p>{tx(O.text)}{over.opened ? ` ${tx(O.more)}` : ""}</p>
        <div className="hunt-haul">
          {HUNT_ESSENCE_IDS.map((id) => <span key={id} title={tx(HUNT_ESSENCES[id].name)}><EssenceGem id={id} /> +{over.got[id]}</span>)}
        </div>
        <p className="hunt-sum">
          <span>{tx("Derrubados")}: <b>{over.kills}</b></span> <span>{tx("Nível")}: <b>{over.level}</b></span> <span>{tx("Tempo")}: <b>{clock(over.t)}</b></span>
        </p>
        <div className="hunt-row">
          <button type="button" className="hunt-btn go" autoFocus onClick={onEnd}>{tx("Voltar ao acampamento")} <kbd>1</kbd></button>
        </div>
      </div>
    </div>
  );
}

/** `icon(id)` = desenho de um item do Santuário · `Win` = a janela de madeira dele. */
export default function HuntStage({ Win, icon, onClose, onRun, ...rest }) {
  useLanguage();
  useControls();
  const [on, setOn] = useState(!FIGHT); // sem combate não há acampamento: entra direto na mata
  const running = useRef(onRun);
  running.current = onRun;
  useEffect(() => {
    if (!FIGHT) running.current(true);
  }, []);
  const go = (v) => {
    sfx.play(v ? "rustle" : "close");
    setOn(v);
    onRun(v);
  };
  if (on) return <Run {...rest} icon={icon} onEnd={FIGHT ? () => go(false) : onClose} />;
  return <Camp garden={rest.garden} update={rest.update} Win={Win} onStart={() => go(true)} onClose={onClose} />;
}
