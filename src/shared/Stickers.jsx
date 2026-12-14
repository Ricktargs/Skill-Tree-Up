// =========================================================
// 🏷️ FIGURINHAS no fundo das Habilidades
// Botão direito → "Colar figurinha": escolhe uma imagem ou GIF animado do PC/celular,
// que vira um adesivo com contorno branco, atrás de tudo da tela.
// Para mexer (mover, girar, tamanho, cantos, contorno): "Mexer nas
// figurinhas" (ou logo depois de colar). Clicar fora ou "Pronto" volta
// a figurinha para trás de tudo. Por perfil; Ctrl+Z desfaz.
// =========================================================
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import './stickers.css';
import { inform } from './Dialog.jsx';
import GifPlayer, { canChangeSpeed, isAnimatedSrc } from './GifPlayer.jsx';

// velocidades da barrinha (0 = parado)
const SPEEDS = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
const speedLabel = (v) => (v <= 0 ? 'parado' : `${String(v).replace('.', ',')}×`);
import { readProfileValue, writeProfileValue } from '../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId, useActiveProfileId } from './activeProfile.js';

const KEY = 'orbe-stickers-v1';
const uid = () => `st_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const read = (pid) => {
  const v = readProfileValue(KEY, pid || getActiveProfileId(), []);
  return Array.isArray(v) ? v : [];
};
const subs = new Set();
let ver = 0;
let editing = false;
let selected = null;
const emit = () => {
  ver += 1;
  subs.forEach((f) => f());
};
const write = (list) => {
  writeProfileValue(KEY, getActiveProfileId(), list);
  emit();
};
const update = (id, patch) => write(read().map((s) => (s.id === id ? { ...s, ...patch } : s)));
const useStore = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => ver);
if (typeof window !== 'undefined') window.addEventListener('rpg-undo-restore', (e) => (e.detail?.keys || []).some((k) => String(k).startsWith(KEY)) && emit());

export const setStickerEditing = (v, id = null) => {
  editing = Boolean(v);
  selected = editing ? id || selected : null;
  emit();
};
export const hasStickers = () => read().length > 0;

const MAX_ORIGINAL = 12 * 1024 * 1024; // GIF animado até 12 MB
const readUrl = (file) =>
  new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = fail;
    r.readAsDataURL(file);
  });
const sizeOf = (src) =>
  new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    img.onerror = fail;
    img.src = src;
  });
/**
 * Imagem → data URL. GIF e WebP (que podem ser animados) e imagens pequenas ficam
 * como estão (a animação continua); fotos grandes diminuem (PNG mantém o fundo transparente).
 */
async function shrink(file) {
  const animated = /gif|webp/i.test(file.type || '') || /\.(gif|webp)$/i.test(file.name || '');
  if ((animated && file.size <= MAX_ORIGINAL) || file.size <= 400 * 1024) {
    const src = await readUrl(file);
    const { w, h } = await sizeOf(src);
    return { src, ratio: h / w };
  }
  if (animated) throw new Error('GIF grande demais');
  const bmp = await createImageBitmap(file);
  const max = 900;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const png = /png|svg/i.test(file.type || '');
  return { src: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88), ratio: c.height / c.width };
}

/** Cola um arquivo de imagem/GIF como figurinha no meio da tela (já para mexer) */
export async function addStickerFile(file) {
  if (!file) return false;
  try {
    const { src, ratio } = await shrink(file);
    const id = uid();
    const w = Math.min(0.22, 0.32 / Math.max(0.6, ratio)); // fração da largura da tela
    const rot = Math.round(Math.random() * 16 - 8);
    write([...read(), { id, src, ratio, x: 0.5, y: 0.5, w, rot, radius: 12, outline: true }]);
    setStickerEditing(true, id);
    return true;
  } catch (err) {
    if (String(err && err.message).includes('grande')) inform({ title: 'GIF grande demais', message: 'O máximo é 12 MB. Tente um GIF menor.' });
    return false;
  }
}

/** Abre a escolha de arquivo (imagem ou GIF) */
export function pasteSticker() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*,.gif';
  input.onchange = () => addStickerFile(input.files && input.files[0]);
  input.click();
}

function Sticker({ s, edit, sel, onSelect }) {
  const ref = useRef(null);
  // arrastar: mover, girar ou mudar o tamanho (em frações da tela)
  const drag = (e, mode) => {
    if (!edit) return;
    e.preventDefault();
    e.stopPropagation();
    onSelect(s.id);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const cx = s.x * W;
    const cy = s.y * H;
    const start = { x: e.clientX, y: e.clientY, sx: s.x, sy: s.y, w: s.w, rot: s.rot };
    const startAng = Math.atan2(e.clientY - cy, e.clientX - cx);
    const startDist = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
    let last = null;
    const move = (ev) => {
      if (mode === 'move') last = { x: Math.min(1, Math.max(0, start.sx + (ev.clientX - start.x) / W)), y: Math.min(1, Math.max(0, start.sy + (ev.clientY - start.y) / H)) };
      else if (mode === 'rot') {
        const a = Math.atan2(ev.clientY - cy, ev.clientX - cx);
        let r = start.rot + ((a - startAng) * 180) / Math.PI;
        if (ev.shiftKey) r = Math.round(r / 15) * 15;
        last = { rot: Math.round(r) };
      } else {
        const d = Math.hypot(ev.clientX - cx, ev.clientY - cy);
        last = { w: Math.min(0.9, Math.max(0.04, start.w * (d / startDist))) };
      }
      const el = ref.current;
      if (!el) return;
      const n = { ...s, ...last };
      el.style.left = `${n.x * 100}vw`;
      el.style.top = `${n.y * 100}vh`;
      el.style.width = `${n.w * 100}vw`;
      el.style.transform = `translate(-50%, -50%) rotate(${n.rot}deg)`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (last) update(s.id, last);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return (
    <div
      ref={ref}
      className={`stk ${s.outline ? 'outline' : ''} ${sel ? 'sel' : ''}`}
      style={{ left: `${s.x * 100}vw`, top: `${s.y * 100}vh`, width: `${s.w * 100}vw`, transform: `translate(-50%, -50%) rotate(${s.rot}deg)`, '--r': `${s.radius || 0}%` }}
      onPointerDown={(e) => drag(e, 'move')}
    >
      <GifPlayer src={s.src} speed={s.speed ?? 1} />
      {edit && sel && (
        <>
          <span className="stk-h stk-rot" title="Girar (Shift: de 15 em 15°)" onPointerDown={(e) => drag(e, 'rot')} />
          <span className="stk-h stk-size" title="Tamanho" onPointerDown={(e) => drag(e, 'size')} />
        </>
      )}
    </div>
  );
}

export default function Stickers() {
  useStore();
  const pid = useActiveProfileId();
  const list = read(pid);
  const [, setTick] = useState(0);
  const sel = list.find((s) => s.id === selected) || null;
  const layerRef = useRef(null);
  const barRef = useRef(null);
  const [barPos, setBarPos] = useState(null);

  // o fundo da tela passa para uma camada atrás das figurinhas
  useLayoutEffect(() => {
    const screen = layerRef.current && layerRef.current.parentElement;
    const bg = screen && screen.querySelector(':scope > .stk-bg');
    if (!screen || !bg) return undefined;
    const copy = () => {
      screen.classList.remove('stk-on');
      const cs = getComputedStyle(screen);
      ['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat'].forEach((p) => (bg.style[p] = cs[p]));
      screen.classList.add('stk-on');
    };
    copy();
    const mo = new MutationObserver(() => requestAnimationFrame(copy));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-ui-theme', 'data-ui-light', 'data-ui-style'] });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] });
    return () => {
      mo.disconnect();
      screen.classList.remove('stk-on');
    };
  }, [list.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // barrinha de opções perto da figurinha escolhida
  useLayoutEffect(() => {
    if (!editing || !sel) return setBarPos(null);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const x = Math.min(W - 170, Math.max(170, sel.x * W));
    const y = sel.y * H + (sel.w * W * (sel.ratio || 1)) / 2 + 26;
    setBarPos({ left: x, top: Math.min(H - 70, y) });
    return undefined;
  }, [sel && sel.x, sel && sel.y, sel && sel.w, sel && sel.id, editing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc ou clicar fora: termina de mexer
  useEffect(() => {
    if (!editing) return undefined;
    const k = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setStickerEditing(false);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        write(read().filter((s) => s.id !== selected));
        selected = null;
        emit();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!list.length) return <span ref={layerRef} hidden />;
  return (
    <>
      <div className="stk-bg" aria-hidden="true" />
      <div
        ref={layerRef}
        className={`stk-layer ${editing ? 'editing' : ''}`}
        onPointerDown={(e) => e.target === e.currentTarget && setStickerEditing(false)}
        onContextMenu={(e) => editing && e.preventDefault()}
      >
        {list.map((s) => (
          <Sticker
            key={s.id}
            s={s}
            edit={editing}
            sel={editing && s.id === selected}
            onSelect={(id) => {
              selected = id;
              setTick((t) => t + 1);
            }}
          />
        ))}
        {editing && sel && barPos && (
          <div ref={barRef} className="stk-bar" style={barPos} onPointerDown={(e) => e.stopPropagation()}>
            <label title="Arredondar os cantos">
              Cantos
              <input type="range" min="0" max="50" value={sel.radius || 0} onChange={(e) => update(sel.id, { radius: Number(e.target.value) })} />
            </label>
            {isAnimatedSrc(sel.src) && canChangeSpeed() && (
              <label title="Velocidade do GIF">
                Velocidade
                <input
                  type="range"
                  min="0"
                  max={SPEEDS.length - 1}
                  step="1"
                  value={Math.max(0, SPEEDS.indexOf(sel.speed ?? 1))}
                  onChange={(e) => update(sel.id, { speed: SPEEDS[Number(e.target.value)] })}
                />
                <b className="stk-speed">{speedLabel(sel.speed ?? 1)}</b>
              </label>
            )}
            <button type="button" className={sel.outline ? 'on' : ''} onClick={() => update(sel.id, { outline: !sel.outline })} title="Contorno branco de figurinha">
              Contorno
            </button>
            <button type="button" onClick={() => write([...read().filter((s) => s.id !== sel.id), sel])} title="Pôr por cima das outras figurinhas">
              Frente
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                write(read().filter((s) => s.id !== sel.id));
                selected = null;
                emit();
              }}
            >
              Remover
            </button>
            <button type="button" className="ok" onClick={() => setStickerEditing(false)}>
              Pronto
            </button>
          </div>
        )}
        {editing && (
          <div className="stk-hint">
            Arraste para mover · bolinha de cima gira · canto muda o tamanho · <b>Esc</b> ou clique fora para terminar
          </div>
        )}
      </div>
    </>
  );
}
