import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ask } from '../../shared/Dialog.jsx';
import './imageStudio.css';
import { tx } from '../../i18n/index.jsx';

// =========================================================
// ESTÚDIO DE IMAGEM (fotos dentro das notas)
// Cortar (livre ou em proporção), girar, espelhar, ajustar brilho/
// contraste/saturação, caneta, marca-texto (grifar), retângulo, seta e
// texto. Tudo o que é desenhado continua solto (dá para selecionar,
// mover e apagar) até salvar. Ctrl+Z / Ctrl+Y desfazem e refazem.
// =========================================================

const COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#ffffff', '#111827'];
const TOOLS = [
  ['select', '🖐', 'Selecionar e mover (V)'],
  ['crop', '✂️', 'Cortar (C)'],
  ['pen', '✏️', 'Caneta (P)'],
  ['hl', '🖍', 'Marca-texto / grifar (H)'],
  ['rect', '▭', 'Retângulo (R)'],
  ['arrow', '➜', 'Seta (A)'],
  ['text', 'T', 'Texto (T)'],
  ['erase', '🧽', 'Apagar desenho (E)']
];
const KEYS = { v: 'select', c: 'crop', p: 'pen', h: 'hl', r: 'rect', a: 'arrow', t: 'text', e: 'erase' };
const ASPECTS = [
  ['Livre', 0],
  ['1:1', 1],
  ['4:3', 4 / 3],
  ['3:4', 3 / 4],
  ['16:9', 16 / 9],
  ['9:16', 9 / 16]
];
const NO_FILTER = { b: 100, c: 100, s: 100 };
const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const filterCss = (f) => `brightness(${f.b}%) contrast(${f.c}%) saturate(${f.s}%)`;
const canvasFrom = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

// ---------- Desenho de cada objeto ----------
function drawAnn(ctx, a) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (a.type === 'pen' || a.type === 'hl') {
    ctx.strokeStyle = a.color;
    ctx.lineWidth = a.size;
    if (a.type === 'hl') {
      // marca-texto: traço largo e translúcido (fica bom em foto clara ou escura)
      ctx.globalAlpha = 0.42;
      ctx.lineCap = 'butt';
    }
    ctx.beginPath();
    a.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (a.points.length === 1) ctx.lineTo(a.points[0][0] + 0.1, a.points[0][1]);
    ctx.stroke();
  } else if (a.type === 'rect') {
    ctx.strokeStyle = a.color;
    ctx.lineWidth = a.size;
    ctx.strokeRect(Math.min(a.x1, a.x2), Math.min(a.y1, a.y2), Math.abs(a.x2 - a.x1), Math.abs(a.y2 - a.y1));
  } else if (a.type === 'arrow') {
    const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1);
    const head = Math.max(10, a.size * 3.2);
    ctx.strokeStyle = a.color;
    ctx.fillStyle = a.color;
    ctx.lineWidth = a.size;
    ctx.beginPath();
    ctx.moveTo(a.x1, a.y1);
    ctx.lineTo(a.x2 - Math.cos(ang) * head * 0.6, a.y2 - Math.sin(ang) * head * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(a.x2, a.y2);
    ctx.lineTo(a.x2 - Math.cos(ang - 0.45) * head, a.y2 - Math.sin(ang - 0.45) * head);
    ctx.lineTo(a.x2 - Math.cos(ang + 0.45) * head, a.y2 - Math.sin(ang + 0.45) * head);
    ctx.closePath();
    ctx.fill();
  } else if (a.type === 'text') {
    const lines = String(a.text || '').split('\n');
    ctx.font = `700 ${a.size}px system-ui, 'Segoe UI', sans-serif`;
    ctx.textBaseline = 'top';
    const lh = a.size * 1.25;
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width), 1);
    if (a.bg) {
      const pad = a.size * 0.35;
      ctx.fillStyle = a.color;
      const r = a.size * 0.3;
      const x = a.x - pad;
      const y = a.y - pad;
      const W = w + pad * 2;
      const H = lh * lines.length + pad * 2 - (lh - a.size);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + W, y, x + W, y + H, r);
      ctx.arcTo(x + W, y + H, x, y + H, r);
      ctx.arcTo(x, y + H, x, y, r);
      ctx.arcTo(x, y, x + W, y, r);
      ctx.fill();
      ctx.fillStyle = isLight(a.color) ? '#111827' : '#ffffff';
      lines.forEach((l, i) => ctx.fillText(l, a.x, a.y + i * lh));
    } else {
      ctx.lineWidth = Math.max(2, a.size / 7);
      ctx.strokeStyle = isLight(a.color) ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.8)';
      lines.forEach((l, i) => ctx.strokeText(l, a.x, a.y + i * lh));
      ctx.fillStyle = a.color;
      lines.forEach((l, i) => ctx.fillText(l, a.x, a.y + i * lh));
    }
  }
  ctx.restore();
}
function isLight(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return r * 0.299 + g * 0.587 + b * 0.114 > 170;
}
const measureCtx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
function bbox(a) {
  if (a.type === 'pen' || a.type === 'hl') {
    const xs = a.points.map((p) => p[0]);
    const ys = a.points.map((p) => p[1]);
    const pad = a.size / 2 + 4;
    return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 };
  }
  if (a.type === 'rect' || a.type === 'arrow') {
    const pad = a.size / 2 + 6;
    return { x: Math.min(a.x1, a.x2) - pad, y: Math.min(a.y1, a.y2) - pad, w: Math.abs(a.x2 - a.x1) + pad * 2, h: Math.abs(a.y2 - a.y1) + pad * 2 };
  }
  const lines = String(a.text || '').split('\n');
  measureCtx.font = `700 ${a.size}px system-ui, 'Segoe UI', sans-serif`;
  const w = Math.max(...lines.map((l) => measureCtx.measureText(l).width), 10);
  const pad = a.bg ? a.size * 0.35 : 4;
  return { x: a.x - pad, y: a.y - pad, w: w + pad * 2, h: a.size * 1.25 * lines.length + pad * 2 };
}
const inBox = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const moveAnn = (a, dx, dy) => {
  if (a.type === 'pen' || a.type === 'hl') return { ...a, points: a.points.map(([x, y]) => [x + dx, y + dy]) };
  if (a.type === 'rect' || a.type === 'arrow') return { ...a, x1: a.x1 + dx, x2: a.x2 + dx, y1: a.y1 + dy, y2: a.y2 + dy };
  return { ...a, x: a.x + dx, y: a.y + dy };
};

export default function ImageStudio({ src, onClose, onSave }) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const [doc, setDoc] = useState(null); // { base: canvas, anns: [], filters }
  const [hist, setHist] = useState({ list: [], i: -1 });
  const [tool, setTool] = useState('select');
  const [color, setColor] = useState('#ef4444');
  const [size, setSize] = useState(6);
  const [textBg, setTextBg] = useState(false);
  const [selId, setSelId] = useState(null);
  const [temp, setTempState] = useState(null); // objeto sendo desenhado agora
  const tempRef = useRef(null);
  const setTemp = (v) => {
    const next = typeof v === 'function' ? v(tempRef.current) : v;
    tempRef.current = next;
    setTempState(next);
  };
  const [crop, setCrop] = useState(null); // { x, y, w, h } em pixels da imagem
  const [aspect, setAspect] = useState(0);
  const [textEdit, setTextEdit] = useState(null); // { x, y, value, id? }
  const [, setTick] = useState(0); // redesenha a moldura do recorte ao mudar o tamanho da janela
  const dragRef = useRef(null);
  // valores mais novos para as ações fora do desenho (texto, salvar)
  const docRef = useRef(null);
  const textRef = useRef(null);
  useEffect(() => {
    docRef.current = doc;
    textRef.current = textEdit;
  });

  // ---------- Abrir a imagem ----------
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const base = canvasFrom(img.naturalWidth, img.naturalHeight);
      base.getContext('2d').drawImage(img, 0, 0);
      const first = { base, anns: [], filters: NO_FILTER };
      setDoc(first);
      setHist({ list: [first], i: 0 });
    };
    img.src = src;
  }, [src]);
  useEffect(() => {
    const on = () => setTick((t) => t + 1);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const W = doc ? doc.base.width : 1;
  const H = doc ? doc.base.height : 1;
  const unit = Math.max(W, H) / 900; // tamanhos proporcionais à imagem
  const dirty = hist.i > 0;

  // ---------- Histórico ----------
  const commit = useCallback(
    (next) => {
      setDoc(next);
      setHist((h) => {
        const list = [...h.list.slice(0, h.i + 1), next].slice(-40);
        return { list, i: list.length - 1 };
      });
    },
    []
  );
  const undo = () => {
    if (hist.i <= 0) return;
    setDoc(hist.list[hist.i - 1]);
    setHist({ ...hist, i: hist.i - 1 });
    setSelId(null);
  };
  const redo = () => {
    if (hist.i >= hist.list.length - 1) return;
    setDoc(hist.list[hist.i + 1]);
    setHist({ ...hist, i: hist.i + 1 });
  };

  // ---------- Desenhar na tela ----------
  useLayoutEffect(() => {
    const c = canvasRef.current;
    if (!c || !doc) return;
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.filter = filterCss(doc.filters);
    ctx.drawImage(doc.base, 0, 0);
    ctx.filter = 'none';
    doc.anns.forEach((a) => drawAnn(ctx, a));
    if (temp) drawAnn(ctx, temp);
    const sel = doc.anns.find((a) => a.id === selId);
    if (sel && tool === 'select') {
      const b = bbox(sel);
      ctx.save();
      ctx.setLineDash([6 * unit, 4 * unit]);
      ctx.lineWidth = Math.max(1.5, 1.5 * unit);
      ctx.strokeStyle = '#38bdf8';
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.restore();
    }
  }, [doc, temp, selId, tool, W, H, unit]);

  // Imagem final (tudo "colado" na foto)
  const flatten = (d = doc) => {
    const c = canvasFrom(d.base.width, d.base.height);
    const ctx = c.getContext('2d');
    ctx.filter = filterCss(d.filters);
    ctx.drawImage(d.base, 0, 0);
    ctx.filter = 'none';
    d.anns.forEach((a) => drawAnn(ctx, a));
    return c;
  };

  // ---------- Coordenadas ----------
  const toImg = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const toScreen = (x, y) => {
    const r = canvasRef.current.getBoundingClientRect();
    const s = stageRef.current.getBoundingClientRect();
    return { left: r.left - s.left + (x / W) * r.width, top: r.top - s.top + (y / H) * r.height, k: r.width / W };
  };

  // ---------- Ferramentas ----------
  const pickTool = (t) => {
    commitText();
    if (t === 'hl' && color === '#ef4444') setColor('#facc15');
    setTool(t);
    setSelId(null);
    if (t === 'crop' && doc) setCrop({ x: W * 0.1, y: H * 0.1, w: W * 0.8, h: H * 0.8 });
    else setCrop(null);
  };
  const hitTest = (x, y) => [...(doc?.anns || [])].reverse().find((a) => inBox(bbox(a), x, y));

  const onDown = (e) => {
    if (!doc || e.button !== 0 || tool === 'crop') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toImg(e);
    if (tool === 'text') {
      const hit = hitTest(p.x, p.y);
      if (hit && hit.type === 'text') setTextEdit({ x: hit.x, y: hit.y, value: hit.text, id: hit.id, size: hit.size, color: hit.color, bg: hit.bg });
      else {
        commitText();
        setTextEdit({ x: p.x, y: p.y, value: '', size: Math.round(size * 4 * unit + 10 * unit), color, bg: textBg });
      }
      return;
    }
    if (tool === 'select') {
      const hit = hitTest(p.x, p.y);
      setSelId(hit ? hit.id : null);
      if (hit) dragRef.current = { kind: 'move', id: hit.id, sx: p.x, sy: p.y, orig: doc.anns };
      return;
    }
    if (tool === 'erase') {
      dragRef.current = { kind: 'erase', removed: false };
      eraseAt(p, true);
      return;
    }
    const s = size * unit;
    if (tool === 'pen' || tool === 'hl') setTemp({ id: uid(), type: tool, color, size: tool === 'hl' ? s * 3.2 : s, points: [[p.x, p.y]] });
    else setTemp({ id: uid(), type: tool, color, size: s, x1: p.x, y1: p.y, x2: p.x, y2: p.y });
    dragRef.current = { kind: 'draw' };
  };
  const eraseAt = (p, first) => {
    const hit = hitTest(p.x, p.y);
    if (!hit) return;
    const next = { ...doc, anns: doc.anns.filter((a) => a.id !== hit.id) };
    if (first || !dragRef.current.removed) commit(next);
    else setDoc(next);
    dragRef.current.removed = true;
  };
  const onMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const p = toImg(e);
    if (d.kind === 'draw') {
      setTemp((t) => {
        if (!t) return t;
        if (t.type === 'pen' || t.type === 'hl') return { ...t, points: [...t.points, [p.x, p.y]] };
        let { x2, y2 } = { x2: p.x, y2: p.y };
        if (e.shiftKey && t.type === 'rect') {
          const m = Math.max(Math.abs(x2 - t.x1), Math.abs(y2 - t.y1));
          x2 = t.x1 + Math.sign(x2 - t.x1 || 1) * m;
          y2 = t.y1 + Math.sign(y2 - t.y1 || 1) * m;
        }
        return { ...t, x2, y2 };
      });
    } else if (d.kind === 'move') {
      const dx = p.x - d.sx;
      const dy = p.y - d.sy;
      setDoc((cur) => ({ ...cur, anns: d.orig.map((a) => (a.id === d.id ? moveAnn(a, dx, dy) : a)) }));
      d.moved = true;
    } else if (d.kind === 'erase') eraseAt(p, false);
  };
  const onUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    const t = tempRef.current;
    if (d.kind === 'draw' && t) {
      const tiny = (t.type === 'rect' || t.type === 'arrow') && Math.hypot(t.x2 - t.x1, t.y2 - t.y1) < 4 * unit;
      const cur = docRef.current || doc;
      if (!tiny) commit({ ...cur, anns: [...cur.anns, t] });
      setTemp(null);
    } else if (d.kind === 'move' && d.moved) commit({ ...doc });
    else if (d.kind === 'erase' && d.removed) commit({ ...doc });
  };

  // ---------- Texto ----------
  const commitText = () => {
    const t = textRef.current;
    const d = docRef.current;
    textRef.current = null;
    setTextEdit(null);
    if (!t || !d) return d;
    const text = t.value.replace(/\s+$/, '');
    const rest = d.anns.filter((a) => a.id !== t.id);
    let next = d;
    if (text) next = { ...d, anns: [...rest, { id: t.id || uid(), type: 'text', x: t.x, y: t.y, text, size: t.size, color: t.color, bg: t.bg }] };
    else if (t.id) next = { ...d, anns: rest };
    if (next !== d) {
      docRef.current = next;
      commit(next);
    }
    return next;
  };

  // ---------- Recorte ----------
  const cropDrag = (e, handle) => {
    e.preventDefault();
    e.stopPropagation();
    const start = toImg(e);
    const c0 = { ...crop };
    const move = (ev) => {
      const p = toImg(ev);
      const dx = p.x - start.x;
      const dy = p.y - start.y;
      let { x, y, w, h } = c0;
      if (handle === 'move') {
        x = clamp(c0.x + dx, 0, W - c0.w);
        y = clamp(c0.y + dy, 0, H - c0.h);
      } else {
        if (handle.includes('l')) {
          x = clamp(c0.x + dx, 0, c0.x + c0.w - 10);
          w = c0.w + (c0.x - x);
        }
        if (handle.includes('r')) w = clamp(c0.w + dx, 10, W - c0.x);
        if (handle.includes('t')) {
          y = clamp(c0.y + dy, 0, c0.y + c0.h - 10);
          h = c0.h + (c0.y - y);
        }
        if (handle.includes('b')) h = clamp(c0.h + dy, 10, H - c0.y);
        if (aspect) {
          // mantém a proporção pela largura
          h = w / aspect;
          if (y + h > H) {
            h = H - y;
            w = h * aspect;
          }
          if (handle.includes('t')) y = c0.y + c0.h - h;
          if (handle.includes('l')) x = c0.x + c0.w - w;
        }
      }
      setCrop({ x, y, w, h });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const setAspectRatio = (a) => {
    setAspect(a);
    if (!a || !crop) return;
    let w = crop.w;
    let h = w / a;
    if (h > H) {
      h = H;
      w = h * a;
    }
    if (w > W) {
      w = W;
      h = w / a;
    }
    setCrop({ x: clamp(crop.x, 0, W - w), y: clamp(crop.y, 0, H - h), w, h });
  };
  const applyCrop = () => {
    if (!crop) return;
    const flat = flatten();
    const c = canvasFrom(crop.w, crop.h);
    c.getContext('2d').drawImage(flat, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
    commit({ base: c, anns: [], filters: NO_FILTER });
    setCrop(null);
    setTool('select');
  };

  // ---------- Girar / espelhar ----------
  const transform = (kind) => {
    commitText();
    const flat = flatten();
    const rot = kind === 'left' || kind === 'right';
    const c = canvasFrom(rot ? flat.height : flat.width, rot ? flat.width : flat.height);
    const ctx = c.getContext('2d');
    ctx.translate(c.width / 2, c.height / 2);
    if (kind === 'right') ctx.rotate(Math.PI / 2);
    if (kind === 'left') ctx.rotate(-Math.PI / 2);
    if (kind === 'flipH') ctx.scale(-1, 1);
    if (kind === 'flipV') ctx.scale(1, -1);
    ctx.drawImage(flat, -flat.width / 2, -flat.height / 2);
    commit({ base: c, anns: [], filters: NO_FILTER });
    setCrop(null);
  };
  const setFilter = (k, v, final) => {
    const next = { ...doc, filters: { ...doc.filters, [k]: v } };
    if (final) commit(next);
    else setDoc(next);
  };

  // ---------- Salvar / fechar ----------
  const save = () => {
    const d = commitText();
    if (!d) return;
    const flat = flatten(d);
    let out = flat.toDataURL('image/webp', 0.9);
    if (!out.startsWith('data:image/webp')) out = flat.toDataURL('image/png');
    onSave(out);
  };
  const close = async () => {
    if (dirty) {
      const ok = await ask({ title: tx('Sair sem salvar?'), message: tx('As mudanças nesta imagem serão perdidas.'), yes: tx('Sair sem salvar'), danger: true });
      if (!ok) return;
    }
    onClose();
  };

  // ---------- Atalhos ----------
  const keysRef = useRef(null);
  useEffect(() => {
    keysRef.current = { undo, redo, close, save, pickTool, selId, doc, textEdit, crop, applyCrop };
  });
  useEffect(() => {
    const onKey = (e) => {
      const k = keysRef.current;
      if (!k || document.querySelector('.ui-dialog-backdrop')) return;
      const typing = e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT');
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key === 'z' || e.key === 'Z') && !typing) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.shiftKey) k.redo();
        else k.undo();
        return;
      }
      if (mod && (e.key === 'y' || e.key === 'Y') && !typing) {
        e.preventDefault();
        e.stopImmediatePropagation();
        k.redo();
        return;
      }
      if (mod && e.key === 's') {
        e.preventDefault();
        e.stopImmediatePropagation();
        k.save();
        return;
      }
      if (typing) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        if (k.crop) k.pickTool('select');
        else k.close();
      } else if (e.key === 'Enter' && k.crop) k.applyCrop();
      else if ((e.key === 'Delete' || e.key === 'Backspace') && k.selId && k.doc) {
        commit({ ...k.doc, anns: k.doc.anns.filter((a) => a.id !== k.selId) });
        setSelId(null);
      } else if (!mod && !e.altKey && KEYS[e.key.toLowerCase()]) k.pickTool(KEYS[e.key.toLowerCase()]);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [commit]);

  const selAnn = doc && doc.anns.find((a) => a.id === selId);
  const recolor = (c) => {
    setColor(c);
    if (selAnn) commit({ ...doc, anns: doc.anns.map((a) => (a.id === selId ? { ...a, color: c } : a)) });
    if (textEdit) setTextEdit({ ...textEdit, color: c });
  };

  // posição da caixa de texto e da moldura de recorte na tela
  const textBox = textEdit && canvasRef.current ? toScreen(textEdit.x, textEdit.y) : null;
  const cropBox = crop && canvasRef.current ? { a: toScreen(crop.x, crop.y), b: toScreen(crop.x + crop.w, crop.y + crop.h) } : null;
  const showColor = ['pen', 'hl', 'rect', 'arrow', 'text', 'select'].includes(tool);

  return (
    <div className="is-backdrop" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="is-window" role="dialog" aria-label={tx('Editar imagem')}>
        <header className="is-top">
          <strong>{tx('🖼 Editar imagem')}</strong>
          <span className="is-dim">
            {W} × {H}px
          </span>
          <div className="is-gap" />
          <button type="button" className="is-btn" onClick={undo} disabled={hist.i <= 0} title={tx('Desfazer (Ctrl+Z)')}>
            ↶
          </button>
          <button type="button" className="is-btn" onClick={redo} disabled={hist.i >= hist.list.length - 1} title={tx('Refazer (Ctrl+Y)')}>
            ↷
          </button>
          <button type="button" className="is-btn is-ghost" onClick={close}>
            {tx('Cancelar')}
          </button>
          <button type="button" className="is-btn is-primary" onClick={save} disabled={!doc} title={tx('Salvar (Ctrl+S)')}>
            {tx('Salvar')}
          </button>
        </header>

        <div className="is-body">
          <nav className="is-tools" aria-label={tx('Ferramentas')}>
            {TOOLS.map(([id, ico, label]) => (
              <button key={id} type="button" className={`is-tool ${tool === id ? 'on' : ''}`} onClick={() => pickTool(id)} title={tx(label)} aria-label={tx(label)}>
                <span className={id === 'text' ? 'is-t' : ''}>{tx(ico)}</span>
              </button>
            ))}
            <span className="is-tools-sep" />
            <button type="button" className="is-tool" onClick={() => transform('left')} title={tx('Girar para a esquerda')}>
              ⟲
            </button>
            <button type="button" className="is-tool" onClick={() => transform('right')} title={tx('Girar para a direita')}>
              ⟳
            </button>
            <button type="button" className="is-tool" onClick={() => transform('flipH')} title={tx('Espelhar na horizontal')}>
              ⇋
            </button>
            <button type="button" className="is-tool" onClick={() => transform('flipV')} title={tx('Espelhar na vertical')}>
              ⇵
            </button>
          </nav>

          <div
            ref={stageRef}
            className={`is-stage is-tool-${tool}`}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) {
                commitText();
                setSelId(null);
              }
            }}
          >
            <canvas ref={canvasRef} className="is-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
            {cropBox && (
              <>
                <div className="is-crop-shade" />
                <div
                  className="is-crop"
                  style={{ left: cropBox.a.left, top: cropBox.a.top, width: cropBox.b.left - cropBox.a.left, height: cropBox.b.top - cropBox.a.top }}
                  onPointerDown={(e) => cropDrag(e, 'move')}
                >
                  {['tl', 't', 'tr', 'r', 'br', 'b', 'bl', 'l'].map((h) => (
                    <span key={h} className={`is-h is-h-${h}`} onPointerDown={(e) => cropDrag(e, h)} />
                  ))}
                  <span className="is-crop-size">
                    {Math.round(crop.w)} × {Math.round(crop.h)}
                  </span>
                </div>
              </>
            )}
            {textBox && (
              <textarea
                className="is-text-input"
                autoFocus
                value={textEdit.value}
                placeholder={tx('Escreva…')}
                style={{
                  left: textBox.left,
                  top: textBox.top,
                  fontSize: Math.max(12, textEdit.size * textBox.k),
                  color: textEdit.bg ? (isLight(textEdit.color) ? '#111827' : '#fff') : textEdit.color,
                  background: textEdit.bg ? textEdit.color : 'rgb(0 0 0 / 0.25)'
                }}
                rows={Math.max(1, textEdit.value.split('\n').length)}
                onChange={(e) => setTextEdit({ ...textEdit, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    commitText();
                  }
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setTextEdit(null);
                  }
                }}
                onBlur={commitText}
              />
            )}
            {!doc && <div className="is-loading">{tx('Abrindo a imagem…')}</div>}
          </div>

          <aside className="is-side">
            {tool === 'crop' ? (
              <section>
                <h4>{tx('Cortar')}</h4>
                <div className="is-chips">
                  {ASPECTS.map(([label, a]) => (
                    <button key={label} type="button" className={aspect === a ? 'on' : ''} onClick={() => setAspectRatio(a)}>
                      {tx(label)}
                    </button>
                  ))}
                </div>
                <p className="is-hint">{tx('Arraste a moldura ou os cantos. Enter aplica.')}</p>
                <div className="is-row">
                  <button type="button" className="is-btn is-primary" onClick={applyCrop}>
                    {tx('✂️ Aplicar corte')}
                  </button>
                  <button type="button" className="is-btn is-ghost" onClick={() => pickTool('select')}>
                    {tx('Cancelar')}
                  </button>
                </div>
              </section>
            ) : (
              <>
                {showColor && (
                  <section>
                    <h4>{selAnn ? tx('Cor do selecionado') : tx('Cor')}</h4>
                    <div className="is-colors">
                      {COLORS.map((c) => (
                        <button key={c} type="button" className={color === c ? 'on' : ''} style={{ '--c': c }} onClick={() => recolor(c)} aria-label={c} />
                      ))}
                      <label className="is-color-custom" title={tx('Outra cor')}>
                        <input type="color" value={color} onChange={(e) => recolor(e.target.value)} />＋
                      </label>
                    </div>
                  </section>
                )}
                {['pen', 'hl', 'rect', 'arrow', 'text'].includes(tool) && (
                  <section>
                    <h4>{tool === 'text' ? tx('Tamanho da letra') : tool === 'hl' ? tx('Largura do grifo') : tx('Espessura')}</h4>
                    <input type="range" min="1" max="20" value={size} onChange={(e) => setSize(+e.target.value)} />
                  </section>
                )}
                {tool === 'text' && (
                  <section>
                    <label className="is-check">
                      <input
                        type="checkbox"
                        checked={textBg}
                        onChange={(e) => {
                          setTextBg(e.target.checked);
                          if (textEdit) setTextEdit({ ...textEdit, bg: e.target.checked });
                        }}
                      />
                      {tx('Texto com fundo (etiqueta)')}
                    </label>
                    <p className="is-hint">{tx('Clique na imagem para escrever. Clique num texto para editar. Enter termina, Shift+Enter pula linha.')}</p>
                  </section>
                )}
                {tool === 'select' && (
                  <section>
                    <p className="is-hint">{selAnn ? tx('Arraste para mover. Delete apaga.') : tx('Clique num desenho ou texto para selecionar e mover.')}</p>
                    {selAnn && (
                      <button
                        type="button"
                        className="is-btn is-danger"
                        onClick={() => {
                          commit({ ...doc, anns: doc.anns.filter((a) => a.id !== selId) });
                          setSelId(null);
                        }}
                      >
                        {tx('🗑 Apagar selecionado')}
                      </button>
                    )}
                  </section>
                )}
                {tool === 'erase' && <p className="is-hint">{tx('Passe por cima de um desenho ou texto para apagar (a foto não é apagada).')}</p>}
                {doc && (
                  <section>
                    <h4>{tx('Ajustes')}</h4>
                    {[
                      ['b', 'Brilho'],
                      ['c', 'Contraste'],
                      ['s', 'Saturação']
                    ].map(([k, label]) => (
                      <label key={k} className="is-slider">
                        <span>
                          {tx(label)} <small>{doc.filters[k]}%</small>
                        </span>
                        <input
                          type="range"
                          min={k === 's' ? 0 : 40}
                          max={k === 's' ? 200 : 160}
                          value={doc.filters[k]}
                          onChange={(e) => setFilter(k, +e.target.value, false)}
                          onPointerUp={(e) => setFilter(k, +e.target.value, true)}
                          onKeyUp={(e) => setFilter(k, +e.target.value, true)}
                        />
                      </label>
                    ))}
                    {(doc.filters.b !== 100 || doc.filters.c !== 100 || doc.filters.s !== 100) && (
                      <button type="button" className="is-btn is-ghost" onClick={() => commit({ ...doc, filters: NO_FILTER })}>
                        {tx('↺ Sem ajustes')}
                      </button>
                    )}
                  </section>
                )}
              </>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
