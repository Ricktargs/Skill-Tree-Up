// =========================================================
// CONTROLE NA TELA DO SANTUÁRIO (celular e tablet)
// ◀ ▶ ▲ ▼ = andar / porta / escada · botões da direita: 1, 2, 3
// (interagir, plantar, regar) e ⤒ (pular / nadar)
// =========================================================
import { useEffect, useRef } from "react";
import { pressKey } from "../../../shared/touch.js";

function PadButton({ k, code, label, className = "", repeat = false, style }) {
  const held = useRef(false);
  const release = () => {
    if (!held.current) return;
    held.current = false;
    clearInterval(timer.current);
    pressKey(k, false, code);
  };
  const timer = useRef(0);
  useEffect(() => release, []); // soltar ao sair da tela
  return (
    <button
      type="button"
      className={`sanc-pad-btn ${className}`}
      style={style}
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* sem captura */
        }
        held.current = true;
        pressKey(k, true, code);
        if (repeat) timer.current = setInterval(() => pressKey(k, true, code), 190);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
}

/**
 * Posição dos botões de ação em arco (como controle de jogo de celular):
 * o botão grande (pular, ou o primeiro) no canto e os outros em volta dele.
 * Caixa de 196 × 196; devolve { left, top, size } de cada um.
 */
export function arcLayout(buttons) {
  const n = buttons.length;
  let center = buttons.findIndex((b) => b.big);
  if (center < 0) center = 0;
  const others = buttons.map((_, i) => i).filter((i) => i !== center);
  const C = 140;
  const out = [];
  out[center] = { left: C - 34, top: C - 34, size: 68 };
  const span = others.length <= 2 ? [185, 265] : [180, 280];
  others.forEach((idx, k) => {
    const t = others.length === 1 ? 0.5 : k / (others.length - 1);
    const a = ((span[0] + (span[1] - span[0]) * t) * Math.PI) / 180;
    const R = 100;
    out[idx] = { left: C + Math.cos(a) * R - 25, top: C + Math.sin(a) * R - 25, size: 50 };
  });
  void n;
  return out;
}

export default function TouchPad({ full = false, arc = false, buttons = [{ k: " ", label: "⤒", big: true }] }) {
  const pos = arc ? arcLayout(buttons) : null;
  return (
    <div className={`sanc-pad ${arc ? "arc" : ""}`} onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <div className="sanc-pad-dpad">
        {full && <PadButton k="ArrowUp" code="ArrowUp" label="▲" className="up" />}
        <PadButton k="a" label="◀" className="left" />
        {full && <PadButton k="ArrowDown" code="ArrowDown" label="▼" className="down" />}
        <PadButton k="d" label="▶" className="right" />
      </div>
      <div className="sanc-pad-actions">
        {buttons.map((b, i) => (
          <PadButton key={b.label} k={b.k} code={b.code} label={b.label} className={b.big ? "jump" : "act"} style={pos ? { left: pos[i].left, top: pos[i].top, width: pos[i].size, height: pos[i].size } : undefined} />
        ))}
      </div>
    </div>
  );
}
