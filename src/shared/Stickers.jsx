// =========================================================
// 🏷️ FIGURINHAS no fundo das Habilidades
// Botão direito → "Colar figurinha": escolhe uma imagem ou GIF animado do PC/celular,
// que vira um adesivo com contorno branco, atrás de tudo da tela.
// Para mexer (mover, girar, tamanho, cantos, contorno): "Mexer nas
// figurinhas" (ou logo depois de colar). Clicar fora ou "Pronto" volta
// a figurinha para trás de tudo. Por perfil; Ctrl+Z desfaz.
// =========================================================
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import './stickers.css';
import { inform } from './Dialog.jsx';
import GifPlayer, { canChangeSpeed, isAnimatedSrc } from './GifPlayer.jsx';
import StickerBgEditor from './StickerBgEditor.jsx';

// velocidades da barrinha (0 = parado)
const SPEEDS = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
const speedLabel = (v) => (v <= 0 ? 'parado' : `${String(v).replace('.', ',')}×`);
import { readProfileValue, writeProfileValue, profileKey } from '../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId, useActiveProfileId } from './activeProfile.js';
import { rawGetItem } from './imageStore.js';
import { ask, askText } from './Dialog.jsx';
import { tx } from '../i18n/index.jsx';

// ---------- dados: vários LAYOUTS de figurinhas (o "Padrão" é a tela limpa) ----------
// { active: 'default' | id, layouts: [{ id, name, stickers: [...] }] }
const KEY = 'orbe-stickers-v2';
const OLD_KEY = 'orbe-stickers-v1'; // versão antiga: uma lista só (vira "Meu layout")
const DEFAULT = 'default';
const uid = (p = 'st') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
let cache = { raw: null, pid: null, value: null };
function loadAll(pid = getActiveProfileId()) {
  // só relê (e decodifica as imagens) quando o que está gravado mudou
  const raw = `${rawGetItem(profileKey(KEY, pid))}|${rawGetItem(profileKey(OLD_KEY, pid))}`;
  if (cache.pid === pid && cache.raw === raw) return cache.value;
  let v = readProfileValue(KEY, pid, null);
  if (!v || !Array.isArray(v.layouts)) {
    const old = readProfileValue(OLD_KEY, pid, []);
    v = Array.isArray(old) && old.length ? { active: 'l_meu', layouts: [{ id: 'l_meu', name: 'Meu layout', stickers: old }] } : { active: DEFAULT, layouts: [] };
  }
  if (v.active !== DEFAULT && !v.layouts.some((l) => l.id === v.active)) v.active = DEFAULT;
  cache = { raw, pid, value: v };
  return v;
}
const subs = new Set();
let ver = 0;
let editing = false;
let selected = null;
const emit = () => {
  ver += 1;
  subs.forEach((f) => f());
};
function saveAll(all) {
  const pid = getActiveProfileId();
  writeProfileValue(KEY, pid, all);
  try {
    if (rawGetItem(profileKey(OLD_KEY, pid)) !== null) localStorage.removeItem(profileKey(OLD_KEY, pid)); // já passou para a v2
  } catch {
    /* ok */
  }
  emit();
}
const activeLayout = (all) => all.layouts.find((l) => l.id === all.active) || null;
const read = (pid) => {
  const l = activeLayout(loadAll(pid));
  return l && Array.isArray(l.stickers) ? l.stickers : [];
};
// grava as figurinhas do layout aberto (no "Padrão", cria um layout novo)
const write = (list) => {
  const all = loadAll();
  let layouts = all.layouts;
  let active = all.active;
  if (active === DEFAULT) {
    active = uid('l');
    layouts = [...layouts, { id: active, name: `Layout ${layouts.length + 1}`, stickers: [] }];
  }
  saveAll({ active, layouts: layouts.map((l) => (l.id === active ? { ...l, stickers: list } : l)) });
};
const update = (id, patch) => write(read().map((s) => (s.id === id ? { ...s, ...patch } : s)));
const useStore = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => ver);
if (typeof window !== 'undefined') window.addEventListener('rpg-undo-restore', (e) => (e.detail?.keys || []).some((k) => String(k).startsWith('orbe-stickers')) && emit());

export const setStickerEditing = (v, id = null) => {
  editing = Boolean(v);
  selected = editing ? id || selected : null;
  emit();
};
export const hasStickers = () => read().length > 0;

// ---------- layouts ----------
export const stickerLayouts = () => {
  const all = loadAll();
  return { active: all.active, list: [{ id: DEFAULT, name: tx('Padrão (limpo)'), stickers: [] }, ...all.layouts] };
};
export const setStickerLayout = (id) => {
  const all = loadAll();
  if (id !== DEFAULT && !all.layouts.some((l) => l.id === id)) return;
  editing = false;
  selected = null;
  saveAll({ ...all, active: id });
};
let toast = null;
let toastTimer = null;
export function cycleStickerLayout() {
  const { active, list } = stickerLayouts();
  const i = list.findIndex((l) => l.id === active);
  const next = list[(i + 1) % list.length];
  setStickerLayout(next.id);
  clearTimeout(toastTimer);
  toast = next.name;
  emit();
  toastTimer = setTimeout(() => {
    toast = null;
    emit();
  }, 1600);
}
async function newLayout(copy) {
  const all = loadAll();
  const name = await askText({ title: copy ? tx('Duplicar layout') : tx('Novo layout de figurinhas'), message: tx('Nome do layout:'), value: copy ? `${(activeLayout(all) || {}).name || 'Layout'} (cópia)` : `Layout ${all.layouts.length + 1}` });
  if (name === null || name === undefined) return;
  const id = uid('l');
  const stickers = copy ? read().map((s) => ({ ...s, id: uid() })) : [];
  saveAll({ active: id, layouts: [...all.layouts, { id, name: String(name).trim() || `Layout ${all.layouts.length + 1}`, stickers }] });
}
async function renameLayout(id) {
  const all = loadAll();
  const l = all.layouts.find((x) => x.id === id);
  if (!l) return;
  const name = await askText({ title: tx('Renomear layout'), message: tx('Nome do layout:'), value: l.name });
  if (name === null || name === undefined) return;
  saveAll({ ...all, layouts: all.layouts.map((x) => (x.id === id ? { ...x, name: String(name).trim() || x.name } : x)) });
}
async function deleteLayout(id) {
  const all = loadAll();
  const l = all.layouts.find((x) => x.id === id);
  if (!l) return;
  const ok = await ask({ title: tx('Apagar "{name}"?', { name: l.name }), message: tx('As {length} figurinha(s) dele somem. Dá para voltar com Ctrl+Z.', { length: l.stickers.length }), yes: tx('Apagar'), danger: true });
  if (!ok) return;
  saveAll({ active: all.active === id ? DEFAULT : all.active, layouts: all.layouts.filter((x) => x.id !== id) });
}
let layoutsOpen = false;
export const setStickerLayoutsOpen = (v) => {
  layoutsOpen = Boolean(v);
  emit();
};
let pickerOpen = false;
const setPickerOpen = (v) => {
  pickerOpen = Boolean(v);
  emit();
};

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
  if (animated) throw new Error(tx('GIF grande demais'));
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
    // cada figurinha nova cai num lugar um pouco diferente (não some atrás das outras)
    const n = read().length;
    const x = 0.5 + (((n * 37) % 9) - 4) * 0.03;
    const y = 0.45 + (((n * 53) % 7) - 3) * 0.03;
    write([...read(), { id, src, ratio, x, y, w, rot, radius: 12, outline: true }]);
    setStickerEditing(true, id);
    return true;
  } catch (err) {
    if (String(err && err.message).includes('grande')) inform({ title: tx('GIF grande demais'), message: tx('O máximo é 12 MB. Tente um GIF menor.') });
    else inform({ title: tx('Não deu para usar essa imagem'), message: tx('Esse formato não abriu aqui. Tente PNG, JPG, GIF ou WebP.') });
    return false;
  }
}

/** Botão direito → "Colar figurinha": do aparelho ou do GIPHY */
export function pasteSticker() {
  setPickerOpen(true);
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
      style={{ left: `${s.x * 100}vw`, top: `${s.y * 100}vh`, width: `${s.w * 100}vw`, transform: `translate(-50%, -50%) rotate(${s.rot}deg)`, '--r': `${s.radius || 0}%`, '--ow': `${s.ow ?? 3}px` }}
      onPointerDown={(e) => drag(e, 'move')}
    >
      <GifPlayer src={s.src} speed={s.speed ?? 1} />
      {edit && sel && (
        <>
          <span className="stk-h stk-rot" title={tx('Girar (Shift: de 15 em 15°)')} onPointerDown={(e) => drag(e, 'rot')} />
          <span className="stk-h stk-size" title={tx('Tamanho')} onPointerDown={(e) => drag(e, 'size')} />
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

  // barrinha de opções perto da figurinha escolhida — sempre inteira dentro da tela
  useLayoutEffect(() => {
    if (!editing || !sel) return setBarPos(null);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const bw = (barRef.current && barRef.current.offsetWidth) || 420;
    const bh = (barRef.current && barRef.current.offsetHeight) || 48;
    const half = (sel.w * W * (sel.ratio || 1)) / 2;
    const cx = sel.x * W;
    const cy = sel.y * H;
    const left = Math.min(W - bw - 10, Math.max(10, cx - bw / 2));
    let top = cy + half + 26; // embaixo da figurinha
    if (top + bh > H - 10) top = cy - half - 26 - bh; // sem espaço: em cima
    top = Math.min(H - bh - 10, Math.max(10, top));
    setBarPos((p) => ({ left, top, measured: Boolean(barRef.current), k: p && p.k }));
    return undefined;
  }, [sel && sel.x, sel && sel.y, sel && sel.w, sel && sel.id, sel && sel.outline, editing, barPos && barPos.measured]); // eslint-disable-line react-hooks/exhaustive-deps
  // depois de desenhar: se a barrinha saiu da tela (largura real), empurra para dentro
  useLayoutEffect(() => {
    const b = barRef.current;
    if (!b || !barPos) return;
    const r = b.getBoundingClientRect();
    const W = window.innerWidth;
    const H = window.innerHeight;
    let { left, top } = barPos;
    if (r.right > W - 10) left = Math.max(10, W - 10 - r.width);
    if (r.left < 10) left = 10;
    if (r.bottom > H - 10) top = Math.max(10, H - 10 - r.height);
    if (r.top < 10) top = 10;
    if (left !== barPos.left || top !== barPos.top) setBarPos((p) => p && { ...p, left, top });
  });
  const [bgEdit, setBgEdit] = useState(null); // figurinha no editor de fundo

  // Shift+F: alterna entre o Padrão (limpo) e os layouts de figurinhas
  useEffect(() => {
    const k = (e) => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.code !== 'KeyF') return;
      const el = document.activeElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      cycleStickerLayout();
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, []);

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

  const extras = (
    <>
      {layoutsOpen && <LayoutsPanel />}
      {pickerOpen && <PickerPanel />}
      {toast && createPortal(<div className="stk-toast">🏷️ {toast}</div>, document.body)}
      {bgEdit &&
        (() => {
          const s = read().find((x) => x.id === bgEdit);
          if (!s) return null;
          return (
            <StickerBgEditor
              src={s.src}
              original={s.orig || s.src}
              onClose={() => setBgEdit(null)}
              onApply={(src, ratio, restore) => {
                update(s.id, restore ? { src, orig: undefined } : { src, orig: s.orig || s.src, ...(ratio ? { ratio } : {}) });
                setBgEdit(null);
              }}
            />
          );
        })()}
    </>
  );
  if (!list.length)
    return (
      <>
        <span ref={layerRef} hidden />
        {extras}
      </>
    );
  return (
    <>
      {extras}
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
          <div ref={barRef} className="stk-bar" style={{ left: barPos.left, top: barPos.top }} onPointerDown={(e) => e.stopPropagation()}>
            <label title={tx('Arredondar os cantos')}>
              {tx('Cantos')}
              <input type="range" min="0" max="50" value={sel.radius || 0} onChange={(e) => update(sel.id, { radius: Number(e.target.value) })} />
            </label>
            {isAnimatedSrc(sel.src) && canChangeSpeed() && (
              <label title={tx('Velocidade do GIF')}>
                {tx('Velocidade')}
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
            <button type="button" className={sel.outline ? 'on' : ''} onClick={() => update(sel.id, { outline: !sel.outline })} title={tx('Contorno branco de figurinha')}>
              {tx('Contorno')}
            </button>
            {sel.outline && (
              <label title={tx('Espessura do contorno')}>
                <input type="range" min="1" max="12" value={sel.ow ?? 3} onChange={(e) => update(sel.id, { ow: Number(e.target.value) })} />
                <b className="stk-speed">{sel.ow ?? 3}px</b>
              </label>
            )}
            <button
              type="button"
              disabled={isAnimatedSrc(sel.src)}
              onClick={() => setBgEdit(sel.id)}
              title={isAnimatedSrc(sel.src) ? tx('Remover fundo funciona em imagens (não em GIF animado)') : tx('Remover o fundo da imagem')}
            >
              {tx('✂️ Fundo')}
            </button>
            <button type="button" onClick={() => write([...read().filter((s) => s.id !== sel.id), sel])} title={tx('Pôr por cima das outras figurinhas')}>
              {tx('Frente')}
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
              {tx('Remover')}
            </button>
            <button type="button" className="ok" onClick={() => setStickerEditing(false)}>
              {tx('Pronto')}
            </button>
          </div>
        )}
        {editing && (
          <div className="stk-hint">
            {tx('Arraste para mover · bolinha de cima gira · canto muda o tamanho ·')} <b>Esc</b> {tx('ou clique fora para terminar')}
          </div>
        )}
      </div>
    </>
  );
}

/* ---------- 🗂️ janela de layouts (botão direito → Layouts de figurinhas) ---------- */
function LayoutsPanel() {
  const { active, list } = stickerLayouts();
  useEffect(() => {
    const away = (e) => !e.target.closest('.stk-layouts, .ui-dialog-backdrop, .ui-dialog') && setStickerLayoutsOpen(false);
    const esc = (e) => e.key === 'Escape' && !document.querySelector('.ui-dialog-backdrop') && (e.stopImmediatePropagation(), setStickerLayoutsOpen(false));
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', esc, true);
    };
  }, []);
  return createPortal(
    <div className="stk-layouts" role="dialog" aria-label={tx('Layouts de figurinhas')}>
      <header>
        <b>{tx('🏷️ Layouts de figurinhas')}</b>
        <button type="button" className="stk-lx" onClick={() => setStickerLayoutsOpen(false)} aria-label={tx('Fechar')}>
          ✕
        </button>
      </header>
      <p className="stk-lhint">
        {tx('Escolha qual conjunto de figurinhas aparece.')} <kbd>Shift</kbd>+<kbd>F</kbd> {tx('alterna entre eles.')}
      </p>
      <div className="stk-llist">
        {list.map((l) => (
          <div key={l.id} className={`stk-litem ${active === l.id ? 'on' : ''}`}>
            <button type="button" className="stk-lpick" onClick={() => setStickerLayout(l.id)}>
              <span className="stk-lradio" />
              <span>
                {l.name}
                <small>{l.id === DEFAULT ? tx('tela limpa, sem figurinhas') : tx('{length} figurinha(s)', { length: l.stickers.length })}</small>
              </span>
            </button>
            {l.id !== DEFAULT && (
              <>
                <button type="button" className="stk-lic" title={tx('Renomear')} onClick={() => renameLayout(l.id)}>
                  ✏️
                </button>
                <button type="button" className="stk-lic" title={tx('Apagar')} onClick={() => deleteLayout(l.id)}>
                  🗑️
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <div className="stk-lbtns">
        <button type="button" onClick={() => newLayout(false)}>
          {tx('+ Novo layout')}
        </button>
        {active !== DEFAULT && (
          <button type="button" onClick={() => newLayout(true)}>
            {tx('Duplicar este')}
          </button>
        )}
        {active !== DEFAULT && (
          <button
            type="button"
            className="ok"
            onClick={() => {
              setStickerLayoutsOpen(false);
              setStickerEditing(true);
            }}
          >
            {tx('Mexer nas figurinhas')}
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}

/* ---------- ➕ colar figurinha: do aparelho ou do GIPHY ---------- */
const GIPHY_KEY = 'orbe-giphy-key';
const giphyKey = () => {
  try {
    return localStorage.getItem(GIPHY_KEY) || '';
  } catch {
    return '';
  }
};
function PickerPanel() {
  const [tab, setTab] = useState('files');
  const [key, setKey] = useState(giphyKey);
  const [draftKey, setDraftKey] = useState('');
  const [kind, setKind] = useState('stickers'); // figurinhas (fundo transparente) ou gifs
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState('');
  const fileRef = useRef(null);
  useEffect(() => {
    const away = (e) => !e.target.closest('.stk-picker') && setPickerOpen(false);
    const esc = (e) => e.key === 'Escape' && (e.stopImmediatePropagation(), setPickerOpen(false));
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', esc, true);
    };
  }, []);
  // busca no GIPHY (espera parar de digitar); vazio = em alta
  useEffect(() => {
    if (tab !== 'giphy' || !key) return undefined;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setBusy(tx('Procurando…'));
      try {
        const base = `https://api.giphy.com/v1/${kind}/${q.trim() ? 'search' : 'trending'}`;
        const url = `${base}?api_key=${encodeURIComponent(key)}&limit=24&rating=g&lang=pt${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ''}`;
        const res = await fetch(url, { signal: ctl.signal });
        if (res.status === 401 || res.status === 403) {
          setBusy(tx('Essa chave do GIPHY não funcionou. Confira e cole de novo.'));
          setItems([]);
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const d = await res.json();
        setItems((d.data || []).map((g) => ({ id: g.id, title: g.title, preview: g.images?.fixed_width_small?.url || g.images?.fixed_width?.url, full: g.images?.downsized_medium?.url || g.images?.original?.url })));
        setBusy('');
      } catch {
        if (!ctl.signal.aborted) setBusy(tx('Sem internet para buscar agora.'));
      }
    }, 400);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [tab, key, kind, q]);
  const pick = async (it) => {
    setBusy(tx('Baixando…'));
    try {
      const blob = await (await fetch(it.full)).blob();
      setPickerOpen(false);
      await addStickerFile(new File([blob], `${it.id}.gif`, { type: blob.type || 'image/gif' }));
    } catch {
      setBusy(tx('Não deu para baixar esse. Tente outro.'));
    }
  };
  return createPortal(
    <div className="stk-picker" role="dialog" aria-label={tx('Colar figurinha')}>
      <header>
        <b>{tx('🏷️ Colar figurinha')}</b>
        <button type="button" className="stk-lx" onClick={() => setPickerOpen(false)} aria-label={tx('Fechar')}>
          ✕
        </button>
      </header>
      <div className="stk-tabs">
        <button type="button" className={tab === 'files' ? 'on' : ''} onClick={() => setTab('files')}>
          {tx('Do aparelho')}
        </button>
        <button type="button" className={tab === 'giphy' ? 'on' : ''} onClick={() => setTab('giphy')}>
          GIPHY
        </button>
      </div>
      {tab === 'files' && (
        <div className="stk-files">
          <p>{tx('Imagem ou GIF do computador ou do celular (GIF até 12 MB).')}</p>
          <button type="button" className="stk-big" onClick={() => fileRef.current && fileRef.current.click()}>
            {tx('📁 Escolher arquivo')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,.gif"
            hidden
            onChange={(e) => {
              const f = e.target.files && e.target.files[0];
              setPickerOpen(false);
              addStickerFile(f);
            }}
          />
        </div>
      )}
      {tab === 'giphy' && !key && (
        <div className="stk-files">
          <p>
            {tx('O GIPHY pede uma chave grátis para apps. Crie a sua em')} <b>{tx('developers.giphy.com')}</b> {tx('(botão "Create an API Key", tipo "API"), copie e cole aqui:')}
          </p>
          <input className="stk-key" placeholder={tx('Cole a chave do GIPHY')} value={draftKey} onChange={(e) => setDraftKey(e.target.value.trim())} />
          <button
            type="button"
            className="stk-big"
            disabled={draftKey.length < 10}
            onClick={() => {
              try {
                localStorage.setItem(GIPHY_KEY, draftKey);
              } catch {
                /* ok */
              }
              setKey(draftKey);
            }}
          >
            {tx('Salvar chave')}
          </button>
        </div>
      )}
      {tab === 'giphy' && key && (
        <>
          <div className="stk-gsearch">
            <input autoFocus placeholder={kind === 'stickers' ? tx('Buscar figurinhas…') : tx('Buscar GIFs…')} value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="stickers">{tx('Figurinhas')}</option>
              <option value="gifs">{tx('GIFs')}</option>
            </select>
          </div>
          {busy && <p className="stk-busy">{busy}</p>}
          <div className="stk-ggrid">
            {items.map((it) => (
              <button key={it.id} type="button" onClick={() => pick(it)} title={it.title}>
                <img src={it.preview} alt={it.title} loading="lazy" />
              </button>
            ))}
          </div>
          <div className="stk-gfoot">
            <span>{tx('Powered by GIPHY')}</span>
            <button
              type="button"
              className="stk-link"
              onClick={() => {
                try {
                  localStorage.removeItem(GIPHY_KEY);
                } catch {
                  /* ok */
                }
                setKey('');
              }}
            >
              {tx('trocar chave')}
            </button>
          </div>
        </>
      )}
    </div>,
    document.body
  );
}
