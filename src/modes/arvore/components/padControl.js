/* =========================================================
   CONTROLE DE XBOX NO SANTUÁRIO
   Lê o controle a cada quadro e faz três coisas:
   · jogando: analógico esquerdo anda, direito olha em volta, setas
     só viram a mira da arma ou da ferramenta, botões
     apertam as teclas de fábrica (shared/controls.js);
   · na mata: o analógico esquerdo anda, B abre o "voltar" e os de
     interagir, pular e usar servem para o Jabu;
   · com uma janela na frente: vira um cursor (A clica e arrasta,
     B fecha, X faz a atividade, Y é o botão direito, LB e RB
     passam pelas opções (abas, categorias do baú), setas pulam
     de botão em botão e o analógico direito rola).
========================================================= */
import { useEffect, useRef } from "react";
import { ACTIONS, ACTION, HOLD_MS, isPadBusy, padOf, sendKey, setPadOn } from "../../../shared/controls.js";

const DEAD = 0.2;
const WINDOWS = ".modal-backdrop, .ui-dialog-backdrop, .pwd-editor, .px-window, .pw-win-back, .hunt-veil, .pw-panel";
const CLICKABLE = 'button, a[href], input, select, textarea, summary, label, [role="button"], [role="tab"], [data-drop], [data-chest]';
const OPTIONS = '.pw-chest-cats, .pw-tabs, .pw-brew-list, [role="tablist"]'; // LB e RB passam por elas
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Analógico sem a folga do meio: { x, y } de 0 a 1. */
export function stick(x = 0, y = 0) {
  const n = Math.hypot(x, y);
  if (n < DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (n - DEAD) / (0.95 - DEAD)) / n;
  return { x: x * k, y: y * k };
}
/** O botão mais perto na direção apertada: quem está alinhado ganha de quem está só perto. */
export function nextSpot(at, list, dx, dy) {
  let best = null;
  let score = Infinity;
  for (const q of list) {
    const ax = q.x - at.x;
    const ay = q.y - at.y;
    const along = ax * dx + ay * dy;
    if (along < 6) continue;
    const s = along + Math.abs(ax * dy + ay * dx) * 2.4;
    if (s < score) {
      score = s;
      best = q;
    }
  }
  return best;
}
const rolls = (q) => q.scrollHeight > q.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(q).overflowY);
const rollerOf = (el) => {
  for (let q = el; q && q !== document.documentElement; q = q.parentElement) if (rolls(q)) return q;
  return null;
};
// lista que encaixa de linha em linha (mochila): solta o encaixe enquanto rola, senão os passinhos voltam
const loose = new Map();
const unsnap = (box) => {
  clearTimeout(loose.get(box));
  box.style.scrollSnapType = "none";
  loose.set(box, setTimeout(() => {
    loose.delete(box);
    box.style.scrollSnapType = "";
  }, 160));
};
const firstPad = () => {
  const all = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected && p.buttons.length >= 10);
  return all.find((p) => p.mapping === "standard") || all[0] || null;
};
export const pressed = (pad) => pad.buttons.map((b) => b.pressed || b.value > 0.45);

/* ---------- cursor das janelas ---------- */
function makeCursor() {
  const el = document.createElement("div");
  el.className = "pad-cursor";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = '<svg viewBox="0 0 12 16" shape-rendering="crispEdges"><path fill="#17101f" d="M0 0h2v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v2H8v2h1v3H5v-3H4v-1H3v1H2v1H0z"/><path fill="#ffe9b0" d="M1 2h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1H6v2h1v2H6v-3H5v-1H4v-1H3v1H2v1H1z"/></svg>';
  document.body.appendChild(el);
  const C = { x: innerWidth / 2, y: innerHeight / 2, on: null, down: null, lastUp: { t: 0, el: null } };
  const fire = (type, target, more = {}) => {
    if (!target) return true;
    const Kind = type.startsWith("pointer") ? PointerEvent : MouseEvent;
    const bubbles = !/enter|leave/.test(type);
    return target.dispatchEvent(new Kind(type, { bubbles, cancelable: true, composed: true, view: window, clientX: C.x, clientY: C.y, screenX: C.x, screenY: C.y, pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, buttons: C.down ? 1 : 0, ...more }));
  };
  const hover = () => {
    const now = document.elementFromPoint(C.x, C.y);
    if (now === C.on) return;
    if (C.on && C.on.isConnected) ["pointerout", "mouseout"].forEach((t) => fire(t, C.on, { relatedTarget: now }));
    document.querySelectorAll(".pad-hover").forEach((q) => q.classList.remove("pad-hover"));
    if (now) {
      ["pointerover", "mouseover"].forEach((t) => fire(t, now, { relatedTarget: C.on }));
      const q = now.closest(CLICKABLE);
      if (q) q.classList.add("pad-hover");
    }
    C.on = now;
  };
  const place = () => {
    C.x = clamp(C.x, 2, innerWidth - 3);
    C.y = clamp(C.y, 2, innerHeight - 3);
    el.style.transform = `translate(${C.x}px, ${C.y}px)`;
  };
  // barrinha de volume e afins: o navegador não deixa arrastar com clique de mentira
  const slide = (input) => {
    const r = input.getBoundingClientRect();
    const lo = +input.min || 0;
    const hi = input.max === "" ? 100 : +input.max;
    const step = +input.step || 1;
    const v = lo + Math.round(((hi - lo) * clamp((C.x - r.left) / r.width, 0, 1)) / step) * step;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(v));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  C.move = (dx, dy) => {
    C.x += dx;
    C.y += dy;
    place();
    hover();
    const target = C.down ? C.down.el : C.on;
    ["pointermove", "mousemove"].forEach((t) => fire(t, target && target.isConnected ? target : document.body));
    if (C.down && C.down.range) slide(C.down.range);
  };
  C.press = () => {
    hover();
    const t = C.on;
    if (!t) return;
    C.down = { el: t, x: C.x, y: C.y, range: t.matches('input[type="range"]') ? t : null };
    fire("pointerdown", t);
    fire("mousedown", t);
    const field = t.closest("input, textarea, select, [contenteditable='true']");
    if (field) field.focus();
    else if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (C.down && C.down.range) slide(C.down.range);
  };
  // toque rápido do LT num item: ele fica preso no cursor até o próximo toque
  C.pick = () => {
    const D = C.down;
    const slot = D && D.el.isConnected && Math.hypot(C.x - D.x, C.y - D.y) < 6 && D.el.closest(".pw-inv-slot:not(.empty), .pw-item-slot:not(.empty)");
    if (!slot) return false;
    C.carry = true;
    // no inventário o clique só mostra o que é o item; no baú, na forja e na cozinha ele já guardaria
    if (!document.querySelector(".pw-chest-grid, .pw-furnace, .pw-cook")) fire("click", D.el, { detail: 1 });
    return true;
  };
  C.cancel = () => {
    fire("pointercancel", document.body);
    C.down = null;
    C.carry = false;
  };
  C.release = () => {
    C.carry = false;
    if (!C.down) return;
    const from = C.down.el;
    C.down = null;
    const t = document.elementFromPoint(C.x, C.y) || document.body;
    fire("pointerup", t);
    fire("mouseup", t);
    if (!from.isConnected || !(from === t || from.contains(t) || t.contains(from))) return;
    const on = from.contains(t) ? from : t;
    // a lista de opções do sistema não abre por aqui: cada clique passa para a próxima
    if (on.tagName === "SELECT") {
      on.selectedIndex = (on.selectedIndex + 1) % on.options.length;
      on.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    fire("click", on, { detail: 1 });
    const now = performance.now();
    if (now - C.lastUp.t < 320 && C.lastUp.el === on) fire("dblclick", on, { detail: 2 });
    C.lastUp = { t: now, el: on };
  };
  C.menu = () => {
    hover();
    fire("contextmenu", C.on, { button: 2, buttons: 2 });
  };
  C.jump = (dx, dy) => {
    const tops = [...document.querySelectorAll(WINDOWS)];
    const root = tops.length ? tops[tops.length - 1] : document.body;
    // o próximo botão pode estar escondido para baixo (ou para cima) na mesma lista: rola até ele
    const box = dy && rollerOf(C.on);
    if (box) {
      const b = box.getBoundingClientRect();
      const inside = [...box.querySelectorAll(CLICKABLE)].flatMap((q) => {
        const r = q.getBoundingClientRect();
        return q.disabled || r.width < 4 || r.height < 4 || r.height > b.height ? [] : [{ x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }];
      });
      const to = nextSpot(C, inside, 0, dy);
      if (to) {
        const hidden = dy > 0 ? to.y + to.h / 2 + 6 - Math.min(b.bottom, innerHeight) : to.y - to.h / 2 - 6 - Math.max(b.top, 0);
        if (hidden * dy > 0) {
          const was = box.scrollTop;
          box.scrollTop += hidden;
          return C.move(to.x - C.x, to.y - (box.scrollTop - was) - C.y);
        }
      }
    }
    const list = [...root.querySelectorAll(CLICKABLE)].flatMap((q) => {
      if (q.disabled) return [];
      const r = q.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return [];
      const at = { x: clamp(r.left + r.width / 2, 2, innerWidth - 3), y: clamp(r.top + r.height / 2, 2, innerHeight - 3), q };
      const top = document.elementFromPoint(at.x, at.y);
      return top && (q.contains(top) || top.contains(q)) ? [at] : [];
    });
    const to = nextSpot(C, list, dx, dy);
    if (to) C.move(to.x - C.x, to.y - C.y);
    else C.scroll(dx * 90, dy * 90);
  };
  // LB e RB: a opção anterior ou a próxima (abas das lojas, categorias do baú, receitas). Devolve se havia opções
  C.option = (d) => {
    if (C.down) return true;
    const tops = [...document.querySelectorAll(WINDOWS)];
    const root = tops[tops.length - 1];
    const group = root && [...root.querySelectorAll(OPTIONS)].find((q) => q.getClientRects().length);
    if (!group) return false;
    const list = [...group.querySelectorAll("button")].filter((q) => !q.disabled && q.getClientRects().length);
    const now = list.findIndex((q) => q.matches('.on, .active, [aria-selected="true"], [aria-pressed="true"]'));
    const to = list[now < 0 ? (d > 0 ? 0 : list.length - 1) : (now + d + list.length) % list.length];
    if (to) {
      to.click();
      to.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    return true;
  };
  C.scroll = (dx, dy) => {
    hover();
    if (!C.on) return;
    const free = C.on.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: C.x, clientY: C.y, deltaX: dx, deltaY: dy }));
    if (!free) return;
    for (let q = C.on; q && q !== document.documentElement; q = q.parentElement) {
      const css = getComputedStyle(q);
      if ((dy && q.scrollHeight > q.clientHeight + 1 && /auto|scroll/.test(css.overflowY)) || (dx && q.scrollWidth > q.clientWidth + 1 && /auto|scroll/.test(css.overflowX))) {
        unsnap(q);
        q.scrollLeft += dx;
        q.scrollTop += dy;
        break;
      }
    }
    hover();
  };
  // janela nova na frente: o cursor começa no meio dela
  C.show = (box) => {
    const r = box && box.getBoundingClientRect();
    C.x = r ? r.left + r.width / 2 : innerWidth / 2;
    C.y = r ? r.top + r.height / 2 : innerHeight / 2;
    place();
    hover();
  };
  // balão com o que é o item (ou o botão) debaixo da seta: PadTip, em PixelSanctuary.jsx
  let told = "";
  C.tell = () => {
    const q = !C.down && C.on && C.on.isConnected ? C.on.closest("[data-item], [title]") : null;
    const [id, title] = q ? [q.dataset.item || "", q.title] : ["", ""];
    const box = (id || title) && q.getBoundingClientRect();
    const key = box ? [id, title, q.dataset.n, Math.round(box.left), Math.round(box.top)].join("|") : "";
    if (key === told) return;
    told = key;
    window.dispatchEvent(new CustomEvent("orbe-pad-tip", { detail: box ? { id, n: +q.dataset.n || 0, title, box } : null }));
  };
  C.remove = () => {
    window.dispatchEvent(new CustomEvent("orbe-pad-tip", { detail: null }));
    if (C.down) C.release();
    document.querySelectorAll(".pad-hover").forEach((q) => q.classList.remove("pad-hover"));
    if (C.on && C.on.isConnected) ["pointerout", "mouseout"].forEach((t) => fire(t, C.on));
    el.remove();
  };
  return C;
}

/** Dois toques no analógico para o mesmo lado: corre até soltar. `F` = { out, run, t, x, y } (guarda o último toque). */
export function flick(F, x, y, now) {
  const v = Math.hypot(x, y);
  if (F.out && v < 0.3) {
    F.out = false;
    F.run = false;
  } else if (!F.out && v > 0.6) {
    F.out = true;
    F.run = now - F.t < 380 && (x * F.x + y * F.y) / v > 0.7;
    Object.assign(F, { t: now, x: x / v, y: y / v });
  }
  return F.run;
}
/**
 * Liga o controle ao Santuário. `api` = o que o jogo sabe fazer:
 * { here, wrap, top, move(x, y, correr), aim(x, y), look(x, y, dt), poleHeld, canLeave, wantsUp, step(±1), say(texto) }
 */
export function usePad(api) {
  const ref = useRef(api);
  ref.current = api;
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let was = [];
    let since = []; // quando cada botão foi apertado
    let mode = "";
    let cursor = null;
    let wantCursor = false; // pediu o cursor no meio do jogo
    let blockAt = 0;
    let covered = false;
    let repeat = 0;
    let looked = false;
    const tap2 = { out: false, run: false, t: -1e9, x: 0, y: 0 };
    const held = new Map(); // de onde veio -> tecla que está apertada
    const hold = (from, code) => {
      if (held.get(from) === code) return;
      if (held.has(from)) sendKey(held.get(from), false);
      held.delete(from);
      if (code) {
        held.set(from, code);
        sendKey(code, true);
      }
    };
    const tap = (code) => {
      sendKey(code, true);
      sendKey(code, false);
    };
    const letGo = () => {
      [...held.keys()].forEach((k) => hold(k, null));
      ref.current.move(0, 0, false);
      ref.current.aim(0, 0);
      if (cursor) cursor.remove();
      cursor = null;
      mode = "";
    };
    const escape = () => {
      const el = document.activeElement;
      if (el && el.matches("input, textarea, select, [contenteditable='true']")) el.blur();
      else tap("Escape");
    };
    // tem alguma janela por cima do jogo? (as do Santuário e qualquer outra do programa)
    const isCovered = (now) => {
      if (now - blockAt > 160) {
        blockAt = now;
        const wrap = ref.current.wrap();
        const mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
        covered = Boolean(document.querySelector(WINDOWS)) || Boolean(wrap && mid && !wrap.contains(mid));
      }
      return covered;
    };

    const inWindow = (on, edge, up, L, R, dt, now) => {
      if (!cursor) {
        cursor = makeCursor();
        const box = [...document.querySelectorAll(".modal-window, .ui-dialog, .pw-win, .hunt-sheet, .pw-panel")].pop();
        cursor.show(box);
      }
      const v = Math.hypot(L.x, L.y);
      if (v) cursor.move(L.x * v * 980 * dt, L.y * v * 980 * dt);
      if (R.x || R.y) cursor.scroll(R.x * 900 * dt, R.y * 900 * dt);
      // A e LT clicam e arrastam; com um item preso no cursor, qualquer um dos dois solta
      if (edge(0) || edge(6)) cursor.carry ? cursor.release() : cursor.press();
      if (up(0) || (up(6) && !cursor.carry && !cursor.pick())) cursor.release();
      if (edge(2)) hold("act", "Space");
      else if (!on[2]) hold("act", null);
      if (edge(3)) cursor.menu();
      const dir = [[12, 0, -1], [13, 0, 1], [14, -1, 0], [15, 1, 0]].find(([b]) => on[b]);
      if (dir && (edge(dir[0]) || now > repeat)) {
        repeat = now + (edge(dir[0]) ? 380 : 120);
        cursor.jump(dir[1], dir[2]);
      }
      // no inventário, que não tem opções, LB e RB trocam o item da barra
      const turn = edge(5) ? 1 : edge(4) ? -1 : 0;
      if (turn && !cursor.option(turn) && document.querySelector(".pw-inv-info")) ref.current.step(turn);
      cursor.tell();
      const back = edge(1) || [padOf("inventory"), padOf("skills")].some((b) => b > 5 && b < 12 && edge(b));
      if (back && cursor.carry) cursor.cancel();
      else if (back) {
        if (wantCursor && !covered) wantCursor = false;
        else escape();
      } else if (wantCursor && !covered && edge(padOf("cursor"))) wantCursor = false;
    };

    const inHunt = (on, edge, L) => {
      const dir = (id) => on[padOf(id)];
      hold("x", L.x > 0.38 || dir("right") ? "KeyD" : L.x < -0.38 || dir("left") ? "KeyA" : null);
      hold("y", L.y > 0.38 || dir("down") ? "KeyS" : L.y < -0.38 || dir("up") ? "KeyW" : null);
      if (edge(padOf("leave"))) tap("Escape");
      else if (edge(padOf("inventory"))) tap("Numpad8");
      // o Jabu: subir e descer, voar e pousar (a pé, pular), apitar ou dar jabuticaba
      if (edge(padOf("interact")) || edge(padOf("interact2"))) tap("Numpad1");
      hold("jump", on[padOf("jump")] ? "Space" : null);
      if (edge(padOf("use"))) tap("Numpad3");
    };

    const inGame = (on, edge, up, L, R, dt, now) => {
      const A = ref.current;
      const top = A.top();
      const run = Boolean(on[padOf("run")]) || flick(tap2, L.x, top ? L.y : 0, now);
      A.move(L.x, top ? L.y : 0, run);
      // setas: só a mira (com a vara de mangas na mão, inclinam)
      const pole = A.poleHeld();
      const [ax, ay] = [["aimLeft", "aimRight"], ["aimUp", "aimDown"]].map(([a, b]) => (on[padOf(b)] ? 1 : 0) - (on[padOf(a)] ? 1 : 0));
      A.aim(pole ? 0 : ax, pole ? 0 : ay);
      // de lado: o analógico para cima entra na porta ou sobe a escada, mas não pula
      const steep = Math.abs(L.y) > 0.75 && Math.abs(L.x) < 0.45;
      hold("stick", top || !steep ? null : L.y > 0 ? "ArrowDown" : A.wantsUp() ? "ArrowUp" : held.get("stick") === "ArrowUp" ? "ArrowUp" : null);
      if (pole) hold("look", R.x > 0.35 || ax > 0 ? "ArrowRight" : R.x < -0.35 || ax < 0 ? "ArrowLeft" : null);
      else {
        hold("look", null);
        if (R.x || R.y || looked) looked = A.look(R.x, R.y, dt);
      }
      for (const a of ACTIONS) {
        const b = padOf(a.id);
        if (b < 0) continue;
        if (a.id === "smash") {
          if (on[b] && !since[b].done && now - since[b].t > HOLD_MS) {
            since[b].done = true;
            tap(a.key);
          }
        } else if (a.id === "cursor") {
          if (up(b) && since[b] && !since[b].done) wantCursor = true;
        } else if (a.id === "prev" || a.id === "next") {
          if (edge(b)) A.step(a.id === "prev" ? -1 : 1);
        } else if (a.id === "leave") {
          if (edge(b) && A.canLeave()) tap("Escape");
        } else if (a.key || a.as) {
          if (edge(b)) hold(a.id, ACTION[a.as || a.id].key);
          else if (up(b)) hold(a.id, null);
        }
      }
    };

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const pad = firstPad();
      if (!pad || !ref.current.here() || document.hidden || !document.hasFocus() || isPadBusy()) {
        if (mode) letGo();
        was = pad ? pressed(pad) : [];
        return;
      }
      const on = pressed(pad);
      const before = was;
      was = on;
      const edge = (b) => Boolean(on[b] && !before[b]);
      const up = (b) => Boolean(!on[b] && before[b]);
      on.forEach((v, b) => {
        if (edge(b) || !since[b]) since[b] = { t: now, done: !v };
      });
      const L = stick(pad.axes[0], pad.axes[1]);
      const R = stick(pad.axes[2], pad.axes[3]);
      if (L.x || L.y || R.x || R.y || on.some((v, b) => v && !before[b])) setPadOn(true);
      const hunt = document.querySelector(".pw-hunt") && !document.querySelector(".hunt-veil, .pw-win-back, .modal-backdrop, .ui-dialog-backdrop");
      const next = hunt ? "hunt" : isCovered(now) || wantCursor ? "window" : "game";
      if (next !== mode) {
        // trocou de tela: solta tudo; o botão que ainda está apertado não vale na tela nova
        letGo();
        mode = next;
        return;
      }
      if (mode === "window") inWindow(on, edge, up, L, R, dt, now);
      else if (mode === "hunt") inHunt(on, edge, L);
      else inGame(on, edge, up, L, R, dt, now);
    };
    raf = requestAnimationFrame(frame);
    const hello = () => ref.current.here() && ref.current.hello();
    window.addEventListener("gamepadconnected", hello);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("gamepadconnected", hello);
      if (mode) letGo();
      setPadOn(false);
    };
  }, []);
}
