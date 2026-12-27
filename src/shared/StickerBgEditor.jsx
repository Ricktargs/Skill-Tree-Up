// =========================================================
// ✂️ REMOVER FUNDO da figurinha (sem internet, sem IA pesada)
// • Automático: apaga o fundo que encosta nas bordas da imagem, pela cor
//   (ótimo para fundos lisos: figurinhas, logos, prints).
// • Varinha: clique numa área para apagar só ela (ex.: o miolo de um "O").
// • Tolerância: quanto de diferença de cor ainda conta como fundo.
// A borda fica suave (sem serrilhado). Desfazer e voltar ao original.
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../i18n/index.jsx';

const MAX = 900;
const loadImage = (src) =>
  new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });
const dist = (d, i, c) => Math.sqrt((d[i] - c[0]) ** 2 + (d[i + 1] - c[1]) ** 2 + (d[i + 2] - c[2]) ** 2);

/**
 * Apaga, a partir das sementes, os pixels ligados de cor parecida.
 * alpha: Uint8ClampedArray de saída (0 = some). Borda suave entre tol e tol*1.35.
 */
function floodErase(data, w, h, seeds, ref, tol, alpha) {
  const seen = new Uint8Array(w * h);
  const stack = [];
  const soft = tol * 1.35 + 4;
  seeds.forEach((p) => {
    if (!seen[p]) {
      seen[p] = 1;
      stack.push(p);
    }
  });
  while (stack.length) {
    const p = stack.pop();
    const i = p * 4;
    if (data[i + 3] === 0) {
      alpha[p] = 0;
    } else {
      const c = ref || [data[i], data[i + 1], data[i + 2]];
      const dd = dist(data, i, c);
      if (dd > soft) continue;
      // perto do limite: meio transparente (borda suave)
      alpha[p] = Math.min(alpha[p], dd <= tol ? 0 : Math.round(((dd - tol) / (soft - tol)) * 255));
      if (dd > tol) continue;
    }
    const x = p % w;
    const y = (p - x) / w;
    const visit = (q) => {
      if (seen[q]) return;
      seen[q] = 1;
      stack.push(q);
    };
    if (x > 0) visit(p - 1);
    if (x < w - 1) visit(p + 1);
    if (y > 0) visit(p - w);
    if (y < h - 1) visit(p + w);
  }
}

// cor mais comum nas bordas (o "fundo")
function borderColor(data, w, h) {
  const counts = new Map();
  const add = (x, y) => {
    const i = (y * w + x) * 4;
    if (data[i + 3] < 20) return;
    const k = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const c = counts.get(k) || { n: 0, r: 0, g: 0, b: 0 };
    counts.set(k, { n: c.n + 1, r: c.r + data[i], g: c.g + data[i + 1], b: c.b + data[i + 2] });
  };
  for (let x = 0; x < w; x += 1) {
    add(x, 0);
    add(x, h - 1);
  }
  for (let y = 0; y < h; y += 1) {
    add(0, y);
    add(w - 1, y);
  }
  let best = null;
  counts.forEach((v) => {
    if (!best || v.n > best.n) best = v;
  });
  return best ? [best.r / best.n, best.g / best.n, best.b / best.n] : null;
}

export default function StickerBgEditor({ src, original, onApply, onClose }) {
  const canvasRef = useRef(null);
  const base = useRef(null); // { data, w, h } da imagem sem mexer
  const [alpha, setAlpha] = useState(null); // máscara atual
  const [history, setHistory] = useState([]);
  const [tol, setTol] = useState(40);
  const [wand, setWand] = useState(false);
  const [err, setErr] = useState('');

  // carrega a imagem (a figurinha atual)
  useEffect(() => {
    let alive = true;
    loadImage(src)
      .then((img) => {
        if (!alive) return;
        const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, w, h);
        const { data } = g.getImageData(0, 0, w, h);
        base.current = { data, w, h };
        const a = new Uint8ClampedArray(w * h);
        for (let p = 0; p < w * h; p += 1) a[p] = data[p * 4 + 3];
        setAlpha(a);
      })
      .catch(() => setErr(tx('Não deu para abrir essa imagem.')));
    return () => {
      alive = false;
    };
  }, [src]);

  // desenha a prévia
  useEffect(() => {
    const b = base.current;
    const c = canvasRef.current;
    if (!b || !alpha || !c) return;
    c.width = b.w;
    c.height = b.h;
    const out = new ImageData(new Uint8ClampedArray(b.data), b.w, b.h);
    for (let p = 0; p < b.w * b.h; p += 1) out.data[p * 4 + 3] = Math.min(out.data[p * 4 + 3], alpha[p]);
    c.getContext('2d').putImageData(out, 0, 0);
  }, [alpha]);

  const commit = (next) => {
    setHistory((h) => [...h.slice(-19), alpha]);
    setAlpha(next);
  };
  const auto = () => {
    const b = base.current;
    if (!b || !alpha) return;
    const ref = borderColor(b.data, b.w, b.h);
    if (!ref) return setErr(tx('As bordas já são transparentes.'));
    const seeds = [];
    for (let x = 0; x < b.w; x += 1) seeds.push(x, (b.h - 1) * b.w + x);
    for (let y = 0; y < b.h; y += 1) seeds.push(y * b.w, y * b.w + b.w - 1);
    const next = new Uint8ClampedArray(alpha);
    floodErase(b.data, b.w, b.h, seeds, ref, tol, next);
    setErr('');
    commit(next);
  };
  const clickWand = (e) => {
    const b = base.current;
    if (!wand || !b || !alpha) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * b.w);
    const y = Math.floor(((e.clientY - r.top) / r.height) * b.h);
    if (x < 0 || y < 0 || x >= b.w || y >= b.h) return;
    const p = y * b.w + x;
    const i = p * 4;
    const next = new Uint8ClampedArray(alpha);
    floodErase(b.data, b.w, b.h, [p], [b.data[i], b.data[i + 1], b.data[i + 2]], tol, next);
    commit(next);
  };
  const undo = () => {
    if (!history.length) return;
    setAlpha(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
  };
  const apply = () => {
    const c = canvasRef.current;
    if (!c) return;
    onApply(c.toDataURL('image/png'), base.current.h / base.current.w);
  };
  useEffect(() => {
    const k = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.stopImmediatePropagation();
        undo();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  return createPortal(
    <div className="sbg-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sbg-win" role="dialog" aria-label={tx('Remover fundo')}>
        <header>
          <b>{tx('✂️ Remover fundo')}</b>
          <button type="button" className="stk-lx" onClick={onClose} aria-label={tx('Fechar')}>
            ✕
          </button>
        </header>
        <div className={`sbg-stage ${wand ? 'wand' : ''}`}>
          {err && <p className="sbg-err">{err}</p>}
          <canvas ref={canvasRef} onClick={clickWand} title={wand ? tx('Clique numa área para apagar') : undefined} />
        </div>
        <div className="sbg-tools">
          <button type="button" className="ok" onClick={auto}>
            {tx('✨ Remover fundo automático')}
          </button>
          <button type="button" className={wand ? 'on' : ''} onClick={() => setWand((v) => !v)} title={tx('Clique numa área da imagem para apagar só ela')}>
            {tx('🪄 Varinha')} {wand ? tx('(ligada)') : ''}
          </button>
          <label className="sbg-tol" title={tx('Quanto de diferença de cor ainda conta como fundo')}>
            {tx('Tolerância')}
            <input type="range" min="0" max="140" value={tol} onChange={(e) => setTol(Number(e.target.value))} />
            <b>{tol}</b>
          </label>
        </div>
        <div className="sbg-foot">
          <button type="button" onClick={undo} disabled={!history.length}>
            {tx('↶ Desfazer')}
          </button>
          {original && original !== src && (
            <button type="button" onClick={() => onApply(original, null, true)}>
              {tx('Voltar ao original')}
            </button>
          )}
          <span style={{ flex: 1 }} />
          <button type="button" onClick={onClose}>
            {tx('Cancelar')}
          </button>
          <button type="button" className="ok" onClick={apply} disabled={!history.length}>
            {tx('Aplicar')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
