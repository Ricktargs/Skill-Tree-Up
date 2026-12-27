// =========================================================
// 📊 PLANILHAS (P) — parecida com o Google Planilhas, limpa e simples
// Grade com colunas A, B, C… e linhas 1, 2, 3…, barra de fórmula, abas,
// formatação (negrito, cores, R$, %, datas, bordas, alinhamento), estilos
// prontos com prévia, regras de cor, caixas de seleção, copiar/colar do
// Google Planilhas/Excel, preencher arrastando e desfazer.
// Janela igual à do Kanban: pequena, grande ou tela cheia.
// =========================================================
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import '../arvore/App.css';
import '../arvore/ui.css';
import './planilha.css';
import WindowSizes from '../../shared/WindowSizes.jsx';
import { useIsMobile, useWindowSizes } from '../../shared/useFloatingWindow.js';
import { useUiTheme } from '../../shared/uiTheme.js';
import { useActiveProfileId } from '../../shared/activeProfile.js';
import { setPlanilhaOpen } from '../../shared/planilhaPanel.js';
import { setOrganizadorOpen } from '../../shared/organizadorPanel.js';
import { useSaveLater } from '../../shared/useSaveLater.js';
import { raiseWindow } from '../../shared/windowManager.js';
import { ask, askText } from '../../shared/Dialog.jsx';
import { sfx } from '../arvore/lib/sound.js';
import { FUNCTION_LIST, addr, colName, formatValue, makeEvaluator, parseAddr, parseInput, remapFormula, shiftFormula } from './formulas.js';
import { NUMBER_FORMATS, PALETTE, PREVIEW_ROWS, RULE_OPS, STYLE_PRESETS, TEMPLATES, ruleMatches } from './presets.js';
import { tx } from '../../i18n/index.jsx';

const keyFor = (pid) => `orbe-planilhas-v1__${pid || 'default'}`;
const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const DEF_W = 100;
const ROW_H = 25;
const newSheet = (name = 'Página1', extra = {}) => ({ id: uid('sh'), name, rows: 100, cols: 26, cells: {}, colW: {}, rules: [], ...extra });
// o modelo pronto nasce no idioma atual: textos das células e as palavras dentro das fórmulas ("Aprovado")
const localize = (made) => ({
  ...made,
  cells: Object.fromEntries(Object.entries(made.cells || {}).map(([k, c]) => [k, c && typeof c.v === 'string' ? { ...c, v: c.v.startsWith('=') ? c.v.replace(/"([^"]+)"/g, (_, t) => `"${tx(t)}"`) : /^(VERDADEIRO|FALSO)$/.test(c.v) ? c.v : tx(c.v) } : c])),
  ...(made.rules ? { rules: made.rules.map((r) => (typeof r.a === 'string' ? { ...r, a: tx(r.a) } : r)) } : {})
});
const newBook = (name, tpl = TEMPLATES[0]) => {
  const made = localize(tpl.make());
  const sh = newSheet(`${tx('Página')}1`, { ...made, cells: made.cells || {}, colW: made.colW || {}, rules: made.rules || [] });
  return { id: uid('pl'), name, sheets: [sh], active: sh.id, updatedAt: Date.now() };
};
const load = (pid) => {
  try {
    const v = JSON.parse(localStorage.getItem(keyFor(pid)) || 'null');
    if (v && Array.isArray(v.books) && v.books.length) return v;
  } catch {
    /* vazio */
  }
  const b = newBook('Minha planilha');
  return { books: [b], activeId: b.id };
};
const norm = (s) => ({ r1: Math.min(s.r, s.r2), r2: Math.max(s.r, s.r2), c1: Math.min(s.c, s.c2), c2: Math.max(s.c, s.c2) });
const inRange = (r, c, rg) => r >= rg.r1 && r <= rg.r2 && c >= rg.c1 && c <= rg.c2;
const rangeName = (rg) => (rg.r1 === rg.r2 && rg.c1 === rg.c2 ? addr(rg.r1, rg.c1) : `${addr(rg.r1, rg.c1)}:${addr(rg.r2, rg.c2)}`);
const parseRange = (txt) => {
  const [a, b] = String(txt || '').split(':');
  const A = parseAddr(a);
  const B = b ? parseAddr(b) : A;
  return A && B ? { r1: Math.min(A.r, B.r), r2: Math.max(A.r, B.r), c1: Math.min(A.c, B.c), c2: Math.max(A.c, B.c) } : null;
};

// ---------- janelinha de menu (presa na tela) ----------
function Pop({ anchor, onClose, children, width = 240, className = '' }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: anchor.x, top: anchor.y });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(anchor.x, window.innerWidth - r.width - 8)), top: Math.max(8, Math.min(anchor.y, window.innerHeight - r.height - 8)) });
  }, [anchor.x, anchor.y]);
  useEffect(() => {
    const down = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const t = setTimeout(() => window.addEventListener('pointerdown', down, true), 0);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', down, true);
    };
  }, [onClose]);
  return (
    <div ref={ref} className={`pl-pop ${className}`} style={{ ...pos, width }} role="menu" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      {children}
    </div>
  );
}

function Palette({ onPick, onClear, clearLabel }) {
  return (
    <div className="pl-palette">
      {PALETTE.map((c) => (
        <button key={c} type="button" style={{ background: c }} title={c} onClick={() => onPick(c)} />
      ))}
      <label className="pl-palette-custom" title={tx('Outra cor')}>
        <input type="color" onChange={(e) => onPick(e.target.value)} />＋
      </label>
      <button type="button" className="pl-palette-clear" onClick={onClear}>
        {clearLabel}
      </button>
    </div>
  );
}

// prévia de um estilo pronto
function PresetPreview({ p }) {
  return (
    <table className="pl-prev" style={{ borderColor: p.border }}>
      <tbody>
        {PREVIEW_ROWS.map((row, r) => (
          <tr key={r}>
            {row.map((v, c) => {
              const base = r === 0 ? p.header : r % 2 ? p.odd : p.even;
              let { bg, c: color } = base;
              if (r > 0 && p.rules && c === 2) {
                const rule = p.rules.find((ru) => ruleMatches(ru, v));
                if (rule) {
                  bg = rule.bg;
                  color = rule.c;
                }
              }
              const text = r > 0 && c === 1 && p.money ? `R$ ${formatValue(v, { fmt: 'num' })}` : r > 0 && c === 0 && p.checkFirst ? (r === 1 ? '☑' : '☐') : typeof v === 'number' ? formatValue(v) : v;
              return (
                <td key={c} style={{ background: bg, color, fontWeight: base.b ? 700 : 400, borderColor: p.border, textAlign: typeof v === 'number' ? 'right' : 'left' }}>
                  {text}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// embedded: dentro da janela do Organizador (aba 📊 Planilhas), sem janela própria
export default function Planilhas({ embedded = false }) {
  const pid = useActiveProfileId();
  const dark = useUiTheme().dark;
  const isMobile = useIsMobile();
  const panelRef = useRef(null);
  const win = useWindowSizes({ windowKey: 'pl-window', viewKey: 'pl-view', isMobile, panelRef, defaultView: 'full', small: { width: 820, height: 600 } });
  const { view, winStyle, startWinDrag } = win;
  const changeView = (m) => {
    sfx.play('tick');
    win.changeView(m);
  };

  // abriu: vem para a frente das outras janelas
  useEffect(() => {
    if (!embedded) raiseWindow('.pl-root');
  }, [embedded]);
  const [data, setData] = useState(() => load(pid));
  const book = data.books.find((b) => b.id === data.activeId) || data.books[0];
  const sheet = book.sheets.find((s) => s.id === book.active) || book.sheets[0];

  // guardar
  useSaveLater(() => {
    try {
      localStorage.setItem(keyFor(pid), JSON.stringify(data));
    } catch {
      /* sem espaço */
    }
  }, [data, pid], 400);

  // ---------- desfazer (por aba) ----------
  const past = useRef([]);
  const future = useRef([]);
  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  const updateSheet = (fn, record = true) => {
    const before = sheetRef.current;
    const after = fn(before);
    if (after === before) return;
    if (record) {
      past.current.push({ bookId: book.id, sheet: before });
      if (past.current.length > 150) past.current.shift();
      future.current = [];
    }
    setData((d) => ({
      ...d,
      books: d.books.map((b) => (b.id === book.id ? { ...b, updatedAt: Date.now(), sheets: b.sheets.map((s) => (s.id === after.id ? after : s)) } : b))
    }));
  };
  const restore = (entry, to) => {
    setData((d) => ({ ...d, books: d.books.map((b) => (b.id === entry.bookId ? { ...b, active: entry.sheet.id, sheets: b.sheets.map((s) => (s.id === entry.sheet.id ? entry.sheet : s)) } : b)) }));
    to.push({ bookId: entry.bookId, sheet: book.sheets.find((s) => s.id === entry.sheet.id) || sheetRef.current });
  };
  const undo = () => {
    const e = past.current.pop();
    if (e) restore(e, future.current);
  };
  const redo = () => {
    const e = future.current.pop();
    if (e) restore(e, past.current);
  };

  // Ctrl+Z / Ctrl+Y com a planilha na frente (mesmo sem o foco nela)
  useEffect(() => {
    const u = () => undo();
    const r = () => redo();
    window.addEventListener('pl-undo', u);
    window.addEventListener('pl-redo', r);
    return () => {
      window.removeEventListener('pl-undo', u);
      window.removeEventListener('pl-redo', r);
    };
  });

  const setBook = (fn) => setData((d) => ({ ...d, books: d.books.map((b) => (b.id === book.id ? fn(b) : b)) }));

  // ---------- seleção e edição ----------
  const [sel, setSel] = useState({ r: 0, c: 0, r2: 0, c2: 0 });
  const rg = norm(sel);
  const [editing, setEditing] = useState(null); // { r, c, value }
  const [menu, setMenu] = useState(null); // { kind, x, y }
  const ghostRef = useRef(null);
  const editRef = useRef(null);
  const gridRef = useRef(null);
  const dragSel = useRef(false);

  const cellOf = (r, c) => sheet.cells[addr(r, c)];
  const rawOf = (r, c) => {
    const k = cellOf(r, c);
    return k ? k.v : '';
  };
  const valueAt = useMemo(() => makeEvaluator((r, c) => {
    const k = sheet.cells[addr(r, c)];
    return k ? k.v : '';
  }), [sheet.cells]);

  const focusGhost = () => setTimeout(() => ghostRef.current && ghostRef.current.focus({ preventScroll: true }), 0);
  useEffect(() => {
    focusGhost();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet.id]);

  // célula ativa sempre visível
  useEffect(() => {
    const el = gridRef.current && gridRef.current.querySelector(`[data-cell="${sel.r2}-${sel.c2}"]`);
    if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [sel.r2, sel.c2]);

  const setCells = (patches, record = true) =>
    updateSheet((s) => {
      const cells = { ...s.cells };
      Object.entries(patches).forEach(([k, p]) => {
        const cur = cells[k] || { v: '' };
        const next = typeof p === 'function' ? p(cur) : { ...cur, ...p };
        if ((next.v === '' || next.v === undefined) && (!next.s || !Object.keys(next.s).length)) delete cells[k];
        else cells[k] = next;
      });
      return { ...s, cells };
    }, record);

  const commitValue = (r, c, value) => {
    const k = addr(r, c);
    const cur = sheet.cells[k] || { v: '' };
    if (cur.v === value) return;
    const p = parseInput(value);
    const s = { ...(cur.s || {}) };
    // digitou "R$ 10", "50%" ou uma data: já fica no formato
    if (!String(value).startsWith('=') && p.fmt && !s.fmt) s.fmt = p.fmt;
    setCells({ [k]: { v: value, s } });
  };
  const startEdit = (r, c, initial = null) => {
    const k = sheet.cells[addr(r, c)];
    if (k && k.s && k.s.chk) return;
    setEditing({ r, c, value: initial !== null ? initial : rawOf(r, c), typed: initial !== null });
    setTimeout(() => {
      const el = editRef.current;
      if (el) {
        el.focus();
        const n = el.value.length;
        el.setSelectionRange(n, n);
      }
    }, 0);
  };
  const finishing = useRef(false);
  const finishEdit = (move = null) => {
    if (!editing || finishing.current) return;
    finishing.current = true;
    commitValue(editing.r, editing.c, editing.value);
    const { r, c } = editing;
    setEditing(null);
    if (move) go(r + move[0], c + move[1]);
    // na hora: a próxima tecla já vai para a planilha (antes se perdia)
    if (ghostRef.current) ghostRef.current.focus({ preventScroll: true });
    finishing.current = false;
  };
  const cancelEdit = () => {
    finishing.current = true;
    setEditing(null);
    if (ghostRef.current) ghostRef.current.focus({ preventScroll: true });
    finishing.current = false;
  };
  const go = (r, c, extend = false) => {
    const R = Math.max(0, Math.min(sheet.rows - 1, r));
    const C = Math.max(0, Math.min(sheet.cols - 1, c));
    setSel((s) => (extend ? { ...s, r2: R, c2: C } : { r: R, c: C, r2: R, c2: C }));
  };

  // ---------- formatar ----------
  const forRange = (fn, range = rg) => {
    const patches = {};
    for (let r = range.r1; r <= range.r2; r += 1) for (let c = range.c1; c <= range.c2; c += 1) patches[addr(r, c)] = (cur) => fn(cur, r, c);
    setCells(patches);
  };
  const setStyle = (patch) =>
    forRange((cur) => {
      const s = { ...(cur.s || {}), ...patch };
      Object.keys(s).forEach((k) => s[k] === null && delete s[k]);
      return { ...cur, s };
    });
  const active = cellOf(sel.r, sel.c);
  const as = (active && active.s) || {};
  const toggle = (k) => setStyle({ [k]: as[k] ? null : true });
  const bumpDec = (d) => {
    const v = valueAt(sel.r, sel.c);
    const cur = typeof as.dec === 'number' ? as.dec : typeof v === 'number' ? Math.min(6, (String(v).split('.')[1] || '').length) : 2;
    setStyle({ dec: Math.max(0, Math.min(8, cur + d)), fmt: as.fmt && as.fmt !== 'auto' ? as.fmt : 'num' });
  };
  const fontSize = as.fs || 13;
  const setBorders = (mode) =>
    forRange((cur, r, c) => {
      const s = { ...(cur.s || {}) };
      if (mode === 'none') delete s.bd;
      else if (mode === 'all') s.bd = { t: true, r: true, b: true, l: true };
      else s.bd = { t: r === rg.r1 || undefined, b: r === rg.r2 || undefined, l: c === rg.c1 || undefined, r: c === rg.c2 || undefined };
      return { ...cur, s };
    });
  const clearFormat = () => forRange((cur) => ({ v: cur.v }));

  // estilo pronto: aplica na área escolhida (uma célula só: a tabela em volta dela)
  const regionAround = (r0, c0) => {
    let { r1, r2, c1, c2 } = { r1: r0, r2: r0, c1: c0, c2: c0 };
    const filled = (r, c) => r >= 0 && c >= 0 && r < sheet.rows && c < sheet.cols && rawOf(r, c) !== '';
    let grew = true;
    while (grew) {
      grew = false;
      if (r1 > 0 && [...Array(c2 - c1 + 1)].some((_, i) => filled(r1 - 1, c1 + i))) (r1 -= 1), (grew = true);
      if ([...Array(c2 - c1 + 1)].some((_, i) => filled(r2 + 1, c1 + i))) (r2 += 1), (grew = true);
      if (c1 > 0 && [...Array(r2 - r1 + 1)].some((_, i) => filled(r1 + i, c1 - 1))) (c1 -= 1), (grew = true);
      if ([...Array(r2 - r1 + 1)].some((_, i) => filled(r1 + i, c2 + 1))) (c2 += 1), (grew = true);
    }
    return { r1, r2, c1, c2 };
  };
  const applyPreset = (p) => {
    const range = rg.r1 === rg.r2 && rg.c1 === rg.c2 ? regionAround(rg.r1, rg.c1) : rg;
    const numCols = new Set();
    for (let c = range.c1; c <= range.c2; c += 1) {
      for (let r = range.r1 + 1; r <= range.r2; r += 1) if (typeof valueAt(r, c) === 'number') numCols.add(c);
    }
    const patches = {};
    for (let r = range.r1; r <= range.r2; r += 1)
      for (let c = range.c1; c <= range.c2; c += 1) {
        const base = r === range.r1 ? p.header : (r - range.r1) % 2 ? p.odd : p.even;
        patches[addr(r, c)] = (cur) => {
          const s = { ...(cur.s || {}), bg: base.bg, c: base.c, bc: p.border, bd: { t: true, r: true, b: true, l: true } };
          if (base.b) s.b = true;
          else delete s.b;
          if (p.money && r > range.r1 && numCols.has(c)) s.fmt = 'brl';
          if (p.checkFirst && r > range.r1 && c === range.c1) {
            s.chk = true;
            s.al = 'center';
          }
          return { ...cur, s };
        };
      }
    updateSheet((s) => {
      const cells = { ...s.cells };
      Object.entries(patches).forEach(([k, f]) => (cells[k] = f(cells[k] || { v: '' })));
      let rules = s.rules || [];
      if (p.rules) {
        const area = rangeName({ ...range, r1: range.r1 + 1 });
        rules = [...rules.filter((ru) => ru.range !== area), ...p.rules.map((ru) => ({ ...ru, range: area }))];
      }
      return { ...s, cells, rules };
    });
    setSel({ r: range.r1, c: range.c1, r2: range.r2, c2: range.c2 });
    setMenu(null);
    sfx.play('tick');
  };

  // ---------- copiar, recortar, colar ----------
  const clip = useRef(null); // { text, cells: [[cell]], from: {r,c}, cut }
  const tsvOf = (range) => {
    const lines = [];
    for (let r = range.r1; r <= range.r2; r += 1) {
      const row = [];
      for (let c = range.c1; c <= range.c2; c += 1) row.push(formatValue(valueAt(r, c), (cellOf(r, c) || {}).s || {}));
      lines.push(row.join('\t'));
    }
    return lines.join('\n');
  };
  const doCopy = (e, cut = false) => {
    const cells = [];
    for (let r = rg.r1; r <= rg.r2; r += 1) {
      const row = [];
      for (let c = rg.c1; c <= rg.c2; c += 1) row.push(cellOf(r, c) ? JSON.parse(JSON.stringify(cellOf(r, c))) : null);
      cells.push(row);
    }
    const text = tsvOf(rg);
    clip.current = { text, cells, from: { r: rg.r1, c: rg.c1 }, cut, range: rg };
    if (e && e.clipboardData) {
      e.clipboardData.setData('text/plain', text);
      e.preventDefault();
    } else if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
  };
  const pasteText = (text) => {
    const at = { r: rg.r1, c: rg.c1 };
    const internal = clip.current && clip.current.text.replace(/\r/g, '') === String(text).replace(/\r/g, '');
    const patches = {};
    if (internal) {
      const { cells, from, cut, range } = clip.current;
      if (cut) {
        for (let r = range.r1; r <= range.r2; r += 1) for (let c = range.c1; c <= range.c2; c += 1) patches[addr(r, c)] = () => ({ v: '' });
      }
      cells.forEach((row, i) =>
        row.forEach((cell, j) => {
          const r = at.r + i;
          const c = at.c + j;
          patches[addr(r, c)] = () => (cell ? { ...cell, v: cut ? cell.v : shiftFormula(cell.v, r - (from.r + i), c - (from.c + j)) } : { v: '' });
        })
      );
      if (cut) clip.current = null;
    } else {
      const rows = String(text).replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
      rows.forEach((row, i) => row.forEach((v, j) => (patches[addr(at.r + i, at.c + j)] = (cur) => ({ ...cur, v }))));
    }
    const h = internal ? clip.current?.cells?.length || 1 : 1;
    updateSheet((s) => {
      const cells = { ...s.cells };
      let maxR = s.rows;
      let maxC = s.cols;
      Object.entries(patches).forEach(([k, f]) => {
        const next = f(cells[k] || { v: '' });
        const a = parseAddr(k);
        maxR = Math.max(maxR, a.r + 1);
        maxC = Math.max(maxC, a.c + 1);
        if (next.v === '' && !next.s) delete cells[k];
        else cells[k] = next;
      });
      return { ...s, cells, rows: maxR, cols: maxC };
    });
    return h;
  };

  // ---------- linhas e colunas ----------
  const remapAll = (s, axis, at, delta) => {
    const cells = {};
    Object.entries(s.cells).forEach(([k, cell]) => {
      const a = parseAddr(k);
      let { r, c } = a;
      if (axis === 'row') {
        if (delta < 0 && r >= at && r < at - delta) return;
        if (r >= at) r += delta;
      } else {
        if (delta < 0 && c >= at && c < at - delta) return;
        if (c >= at) c += delta;
      }
      cells[addr(r, c)] = { ...cell, v: remapFormula(cell.v, axis, at, delta) };
    });
    const colW = {};
    Object.entries(s.colW || {}).forEach(([col, w]) => {
      let i = parseAddr(`${col}1`).c;
      if (axis === 'col') {
        if (delta < 0 && i >= at && i < at - delta) return;
        if (i >= at) i += delta;
      }
      colW[colName(i)] = w;
    });
    return { ...s, cells, colW, rows: axis === 'row' ? Math.max(1, s.rows + delta) : s.rows, cols: axis === 'col' ? Math.max(1, s.cols + delta) : s.cols };
  };
  const insertRows = (at, n = 1) => updateSheet((s) => remapAll(s, 'row', at, n));
  const insertCols = (at, n = 1) => updateSheet((s) => remapAll(s, 'col', at, n));
  const deleteRows = () => updateSheet((s) => remapAll(s, 'row', rg.r1, -(rg.r2 - rg.r1 + 1)));
  const deleteCols = () => updateSheet((s) => remapAll(s, 'col', rg.c1, -(rg.c2 - rg.c1 + 1)));
  const clearRange = () => forRange((cur) => (cur.s ? { ...cur, v: cur.s.chk ? 'FALSO' : '' } : { v: '' }));

  // ordenar pela coluna da célula ativa (com uma célula só: tudo abaixo da linha 1)
  const sortBy = (dir) => {
    let range = rg;
    if (rg.r1 === rg.r2) {
      const region = regionAround(rg.r1, rg.c1);
      range = { ...region, r1: region.r1 + 1 }; // a 1ª linha é o cabeçalho
    }
    const col = sel.c;
    const rows = [];
    for (let r = range.r1; r <= range.r2; r += 1) {
      const row = [];
      for (let c = range.c1; c <= range.c2; c += 1) row.push(cellOf(r, c) || null);
      rows.push({ key: valueAt(r, col), row });
    }
    rows.sort((a, b) => {
      const x = a.key;
      const y = b.key;
      if (x === '' && y !== '') return 1;
      if (y === '' && x !== '') return -1;
      const res = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR', { numeric: true, sensitivity: 'base' });
      return dir === 'asc' ? res : -res;
    });
    const patches = {};
    rows.forEach((item, i) => item.row.forEach((cell, j) => (patches[addr(range.r1 + i, range.c1 + j)] = () => (cell ? { ...cell } : { v: '' }))));
    setCells(patches);
    sfx.play('tick');
  };

  // ---------- preencher arrastando o quadradinho ----------
  const fillTo = (target) => {
    const src = rg;
    const h = src.r2 - src.r1 + 1;
    const w = src.c2 - src.c1 + 1;
    const patches = {};
    const down = target.r2 > src.r2;
    const right = target.c2 > src.c2;
    // série de números (1, 2, 3… ou 5, 10, 15…)
    const step = (r, c, k) => {
      if (down && h >= 2) {
        const a = valueAt(src.r2 - 1, c);
        const b = valueAt(src.r2, c);
        if (typeof a === 'number' && typeof b === 'number' && !String(rawOf(src.r2, c)).startsWith('=')) return b + (b - a) * k;
      }
      if (right && w >= 2) {
        const a = valueAt(r, src.c2 - 1);
        const b = valueAt(r, src.c2);
        if (typeof a === 'number' && typeof b === 'number' && !String(rawOf(r, src.c2)).startsWith('=')) return b + (b - a) * k;
      }
      return null;
    };
    for (let r = target.r1; r <= target.r2; r += 1)
      for (let c = target.c1; c <= target.c2; c += 1) {
        if (inRange(r, c, src)) continue;
        const sr = src.r1 + ((((r - src.r1) % h) + h) % h);
        const sc = src.c1 + ((((c - src.c1) % w) + w) % w);
        const cell = cellOf(sr, sc);
        const k = down ? r - src.r2 : c - src.c2;
        const series = step(r, c, k);
        patches[addr(r, c)] = () =>
          series !== null ? { ...(cell || {}), v: String(series).replace('.', ',') } : cell ? { ...cell, v: shiftFormula(cell.v, r - sr, c - sc) } : { v: '' };
      }
    setCells(patches);
    setSel({ r: target.r1, c: target.c1, r2: target.r2, c2: target.c2 });
  };
  const fillDrag = useRef(null);

  // ---------- teclado (num campo escondido: as teclas não vão para o resto do programa) ----------
  const onGhostKey = (e) => {
    const k = e.key;
    const mod = e.ctrlKey || e.metaKey;
    // já escrevendo (a caixa ainda não pegou o foco): a tecla continua na célula
    if (editing) {
      if (k.length === 1 && !mod && !e.altKey) {
        e.preventDefault();
        setEditing((ed) => ({ ...ed, value: ed.value + k }));
        return;
      }
      onEditKey(e);
      return;
    }
    if (k === 'Escape') {
      e.preventDefault();
      if (menu) setMenu(null);
      else if (embedded) setOrganizadorOpen(false);
      else setPlanilhaOpen(false);
      return;
    }
    if (mod) {
      const l = k.toLowerCase();
      if (l === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (l === 'y') {
        e.preventDefault();
        redo();
      } else if (l === 'b') {
        e.preventDefault();
        toggle('b');
      } else if (l === 'i') {
        e.preventDefault();
        toggle('i');
      } else if (l === 'u') {
        e.preventDefault();
        toggle('u');
      } else if (l === 'a') {
        e.preventDefault();
        setSel({ r: 0, c: 0, r2: sheet.rows - 1, c2: sheet.cols - 1 });
      }
      return; // Ctrl+C/X/V: pelos eventos de copiar/colar
    }
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (moves[k]) {
      e.preventDefault();
      const [dr, dc] = moves[k];
      go(sel.r2 + dr, sel.c2 + dc, e.shiftKey);
      return;
    }
    if (k === 'Tab') {
      e.preventDefault();
      go(sel.r, sel.c + (e.shiftKey ? -1 : 1));
      return;
    }
    if (k === 'Enter' || k === 'F2') {
      e.preventDefault();
      if (as.chk) toggleCheck(sel.r, sel.c);
      else startEdit(sel.r, sel.c);
      return;
    }
    if (k === 'Delete' || k === 'Backspace') {
      e.preventDefault();
      clearRange();
      return;
    }
    if (k === ' ' && as.chk) {
      e.preventDefault();
      toggleCheck(sel.r, sel.c);
      return;
    }
    // qualquer letra/número: começa a escrever na célula
    if (k.length === 1 && !e.altKey) {
      e.preventDefault();
      startEdit(sel.r, sel.c, k);
    }
  };
  const onEditKey = (e) => {
    const k = e.key;
    if (k === 'Enter' && !e.altKey) {
      e.preventDefault();
      finishEdit([e.shiftKey ? -1 : 1, 0]);
    } else if (k === 'Enter' && e.altKey) {
      // Alt+Enter: quebra de linha dentro da célula
      e.preventDefault();
      const el = e.currentTarget;
      const v = `${el.value.slice(0, el.selectionStart)}\n${el.value.slice(el.selectionEnd)}`;
      setEditing((ed) => ({ ...ed, value: v }));
    } else if (k === 'Tab') {
      e.preventDefault();
      finishEdit([0, e.shiftKey ? -1 : 1]);
    } else if (k === 'Escape') {
      e.preventDefault();
      cancelEdit();
    } else if (editing && editing.typed && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) && !String(editing.value).startsWith('=')) {
      e.preventDefault();
      finishEdit({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k]);
    }
  };

  const toggleCheck = (r, c) => {
    const v = valueAt(r, c);
    commitValue(r, c, v === true ? 'FALSO' : 'VERDADEIRO');
    sfx.play('tick');
  };

  // ---------- mouse na grade ----------
  const onCellDown = (e, r, c) => {
    if (e.button === 2) {
      if (!inRange(r, c, rg)) setSel({ r, c, r2: r, c2: c });
      return;
    }
    if (e.button !== 0) return;
    // escrevendo uma fórmula: clicar numa célula põe o endereço dela
    if (editing && String(editing.value).startsWith('=') && /[=(;,+\-*/^&<>:]$/.test(String(editing.value).trimEnd())) {
      e.preventDefault();
      setEditing((ed) => ({ ...ed, value: `${ed.value}${addr(r, c)}` }));
      setTimeout(() => editRef.current && editRef.current.focus(), 0);
      return;
    }
    if (editing) finishEdit();
    e.preventDefault();
    const cell = cellOf(r, c);
    if (cell && cell.s && cell.s.chk && e.target.closest('.pl-chk')) {
      setSel({ r, c, r2: r, c2: c });
      toggleCheck(r, c);
      focusGhost();
      return;
    }
    if (e.shiftKey) setSel((s) => ({ ...s, r2: r, c2: c }));
    else setSel({ r, c, r2: r, c2: c });
    dragSel.current = true;
    focusGhost();
  };
  const onCellEnter = (r, c) => {
    if (fillDrag.current) {
      const src = rg;
      // segue a direção que mais andou (para baixo ou para o lado)
      const dr = r > src.r2 ? r - src.r2 : r < src.r1 ? r - src.r1 : 0;
      const dc = c > src.c2 ? c - src.c2 : c < src.c1 ? c - src.c1 : 0;
      fillDrag.current.target =
        Math.abs(dr) >= Math.abs(dc)
          ? { r1: Math.min(src.r1, r), r2: Math.max(src.r2, r), c1: src.c1, c2: src.c2 }
          : { r1: src.r1, r2: src.r2, c1: Math.min(src.c1, c), c2: Math.max(src.c2, c) };
      setFillPreview(fillDrag.current.target);
      return;
    }
    if (dragSel.current) setSel((s) => ({ ...s, r2: r, c2: c }));
  };
  const [fillPreview, setFillPreview] = useState(null);
  useEffect(() => {
    const up = () => {
      dragSel.current = false;
      if (fillDrag.current) {
        const t = fillDrag.current.target;
        fillDrag.current = null;
        setFillPreview(null);
        if (t && (t.r2 - t.r1 !== rg.r2 - rg.r1 || t.c2 - t.c1 !== rg.c2 - rg.c1)) fillTo(t);
      }
    };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  });

  // largura da coluna: arrastando a borda do cabeçalho
  const startColResize = (e, c) => {
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX;
    const name = colName(c);
    const base = (sheet.colW && sheet.colW[name]) || DEF_W;
    let last = base;
    const move = (ev) => {
      last = Math.max(30, Math.round(base + ev.clientX - sx));
      updateSheet((s) => ({ ...s, colW: { ...(s.colW || {}), [name]: last } }), false);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      past.current.push({ bookId: book.id, sheet: { ...sheetRef.current, colW: { ...(sheetRef.current.colW || {}), [name]: base } } });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // ---------- planilhas (arquivos) e abas ----------
  const newPlanilha = (tpl) => {
    const n = data.books.length + 1;
    const b = newBook(tpl.id === 'blank' ? `Planilha ${n}` : tpl.name, tpl);
    setData((d) => ({ books: [...d.books, b], activeId: b.id }));
    past.current = [];
    future.current = [];
    setSel({ r: 0, c: 0, r2: 0, c2: 0 });
    setMenu(null);
    sfx.play('open');
  };
  const renameBook = async (b) => {
    const name = await askText({ title: tx('Nome da planilha'), value: b.name, yes: tx('Salvar') });
    if (name && name.trim()) setData((d) => ({ ...d, books: d.books.map((x) => (x.id === b.id ? { ...x, name: name.trim().slice(0, 60) } : x)) }));
  };
  const deleteBook = async (b) => {
    const ok = await ask({ title: tx('Apagar “{name}”?', { name: b.name }), message: tx('A planilha e todas as abas dela somem.'), yes: tx('Apagar'), danger: true });
    if (!ok) return;
    sfx.play('delete');
    setData((d) => {
      let books = d.books.filter((x) => x.id !== b.id);
      if (!books.length) books = [newBook('Minha planilha')];
      return { books, activeId: books.some((x) => x.id === d.activeId) ? d.activeId : books[0].id };
    });
  };
  const addSheet = () => {
    let n = book.sheets.length + 1;
    while (book.sheets.some((s) => s.name === `${tx('Página')}${n}`)) n += 1;
    const sh = newSheet(`${tx('Página')}${n}`);
    setBook((b) => ({ ...b, sheets: [...b.sheets, sh], active: sh.id }));
    setSel({ r: 0, c: 0, r2: 0, c2: 0 });
  };
  const renameSheet = async (s) => {
    const name = await askText({ title: tx('Nome da aba'), value: s.name, yes: tx('Salvar') });
    if (name && name.trim()) setBook((b) => ({ ...b, sheets: b.sheets.map((x) => (x.id === s.id ? { ...x, name: name.trim().slice(0, 40) } : x)) }));
  };
  const deleteSheet = async (s) => {
    if (book.sheets.length < 2) return;
    const ok = await ask({ title: tx('Apagar a aba “{name}”?', { name: s.name }), yes: tx('Apagar'), danger: true });
    if (!ok) return;
    setBook((b) => {
      const sheets = b.sheets.filter((x) => x.id !== s.id);
      return { ...b, sheets, active: b.active === s.id ? sheets[0].id : b.active };
    });
  };

  // ---------- regras de cor ("Colorir se…") ----------
  const [ruleDraft, setRuleDraft] = useState({ op: 'gt', a: '', b: '', bg: '#e6f4ea', c: '#137333' });
  const addRule = () => {
    updateSheet((s) => ({ ...s, rules: [...(s.rules || []), { ...ruleDraft, range: rangeName(rg) }] }));
    sfx.play('tick');
  };
  const removeRule = (i) => updateSheet((s) => ({ ...s, rules: (s.rules || []).filter((_, j) => j !== i) }));
  const parsedRules = useMemo(() => (sheet.rules || []).map((ru) => ({ ...ru, rg: parseRange(ru.range) })).filter((ru) => ru.rg), [sheet.rules]);

  // ---------- barra de fórmula ----------
  const barValue = editing ? editing.value : String(rawOf(sel.r, sel.c) ?? '');
  const [nameBox, setNameBox] = useState('');
  useEffect(() => setNameBox(rangeName(rg)), [rg.r1, rg.r2, rg.c1, rg.c2]); // eslint-disable-line react-hooks/exhaustive-deps

  const openMenu = (kind, e, extra = {}) => {
    const r = e.currentTarget.getBoundingClientRect();
    setMenu({ kind, x: r.left, y: r.bottom + 6, ...extra });
  };
  const colW = (c) => (sheet.colW && sheet.colW[colName(c)]) || DEF_W;

  // ---------- desenho das células ----------
  const renderCell = (r, c) => {
    const cell = sheet.cells[addr(r, c)];
    const s = (cell && cell.s) || {};
    const v = cell ? valueAt(r, c) : '';
    let bg = s.bg;
    let color = s.c;
    for (const ru of parsedRules) {
      if (inRange(r, c, ru.rg) && ruleMatches(ru, v)) {
        bg = ru.bg || bg;
        color = ru.c || color;
      }
    }
    const isNum = typeof v === 'number';
    const align = s.al || (isNum ? 'right' : typeof v === 'boolean' ? 'center' : 'left');
    const bc = s.bc || 'var(--pl-strong)';
    const style = {
      background: bg,
      color,
      fontWeight: s.b ? 700 : undefined,
      fontStyle: s.i ? 'italic' : undefined,
      textDecoration: [s.u && 'underline', s.st && 'line-through'].filter(Boolean).join(' ') || undefined,
      textAlign: align,
      fontSize: s.fs ? `${s.fs}px` : undefined,
      whiteSpace: s.wrap ? 'pre-wrap' : 'pre',
      borderTop: s.bd && s.bd.t ? `1px solid ${bc}` : undefined,
      borderRight: s.bd && s.bd.r ? `1px solid ${bc}` : undefined,
      borderBottom: s.bd && s.bd.b ? `1px solid ${bc}` : undefined,
      borderLeft: s.bd && s.bd.l ? `1px solid ${bc}` : undefined
    };
    const selected = inRange(r, c, rg);
    const isActive = r === sel.r && c === sel.c;
    const err = v && typeof v === 'object' && v.error;
    return (
      <td
        key={c}
        data-cell={`${r}-${c}`}
        className={`pl-cell ${selected ? 'in-sel' : ''} ${isActive ? 'is-active' : ''} ${err ? 'is-err' : ''} ${fillPreview && inRange(r, c, fillPreview) ? 'in-fill' : ''}`}
        style={style}
        onPointerDown={(e) => onCellDown(e, r, c)}
        onPointerEnter={() => onCellEnter(r, c)}
        onDoubleClick={() => !s.chk && startEdit(r, c)}
        title={err ? tx('Erro na fórmula: {err}', { err }) : undefined}
      >
        {s.chk ? (
          <span className={`pl-chk ${v === true ? 'on' : ''}`}>{v === true ? '☑' : '☐'}</span>
        ) : (
          formatValue(v, s)
        )}
      </td>
    );
  };

  // posição do quadradinho de preencher
  const fillHandle = !editing && !isMobile;

  const tbtn = (label, title, onClick, on = false, cls = '') => (
    <button type="button" className={`pl-tb ${on ? 'on' : ''} ${cls}`} title={title} aria-label={title} onClick={onClick}>
      {label}
    </button>
  );

  return (
    <div
      ref={panelRef}
      className={
        embedded
          ? `arvore-root nr-root pl-embed ${dark ? 'dark-mode' : ''}`
          : `arvore-root nr-root pl-root pl-mode-${isMobile ? 'phone' : view} ${winStyle ? 'pl-floating' : ''} ${dark ? 'dark-mode' : ''}`
      }
      style={embedded ? undefined : winStyle}
      aria-label={tx('Planilhas')}
      onContextMenu={(e) => e.preventDefault()}
    >
      <header
        className="pl-top"
        onPointerDown={(e) => !embedded && startWinDrag(e, 'move')}
        onDoubleClick={(e) => {
          if (embedded || isMobile || e.target.closest('button, input')) return;
          changeView(view === 'full' ? win.lastWin.current : 'full');
        }}
      >
        {!embedded && <span className="pl-logo">P</span>}
        {!embedded && <h1>{tx('Planilhas')}</h1>}
        <button type="button" className="pl-book-btn" onClick={(e) => openMenu('books', e)} title={tx('Suas planilhas')}>
          <span>{book.name}</span> ▾
        </button>
        <span className="pl-top-gap" />
        <button type="button" className="pl-new" onClick={(e) => openMenu('new', e)} title={tx('Nova planilha (em branco ou com exemplo)')}>
          ＋ <span>{tx('Nova')}</span>
        </button>
        {!embedded && !isMobile && <WindowSizes view={view} onChange={changeView} fullLabel={tx('Tela cheia')} />}
        {!embedded && (
          <button type="button" className="nr-window-close" onClick={() => setPlanilhaOpen(false)} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
            ✕
          </button>
        )}
      </header>

      {/* ---------- barra de ferramentas ---------- */}
      <div className="pl-toolbar" role="toolbar" onPointerDown={(e) => e.target.closest('button') && e.preventDefault()}>
        {tbtn('↶', tx('Desfazer (Ctrl+Z)'), undo)}
        {tbtn('↷', tx('Refazer (Ctrl+Y)'), redo)}
        <span className="pl-sep" />
        {tbtn(tx('✨ Estilos'), tx('Estilos prontos para tabelas (com prévia)'), (e) => openMenu('presets', e), false, 'wide')}
        <span className="pl-sep" />
        {tbtn('R$', tx('Moeda (R$)'), () => setStyle({ fmt: as.fmt === 'brl' ? null : 'brl' }), as.fmt === 'brl')}
        {tbtn('%', tx('Porcentagem'), () => setStyle({ fmt: as.fmt === 'pct' ? null : 'pct' }), as.fmt === 'pct')}
        {tbtn('.0', tx('Menos casas decimais'), () => bumpDec(-1))}
        {tbtn('.00', tx('Mais casas decimais'), () => bumpDec(1))}
        {tbtn('123 ▾', tx('Formatos de número'), (e) => openMenu('numfmt', e), false, 'wide')}
        <span className="pl-sep" />
        {tbtn('−', tx('Diminuir a letra'), () => setStyle({ fs: Math.max(8, fontSize - 1) }))}
        <span className="pl-fs">{fontSize}</span>
        {tbtn('+', tx('Aumentar a letra'), () => setStyle({ fs: Math.min(36, fontSize + 1) }))}
        <span className="pl-sep" />
        {tbtn(<b>B</b>, tx('Negrito (Ctrl+B)'), () => toggle('b'), as.b)}
        {tbtn(<i>I</i>, tx('Itálico (Ctrl+I)'), () => toggle('i'), as.i)}
        {tbtn(<u>U</u>, tx('Sublinhado (Ctrl+U)'), () => toggle('u'), as.u)}
        {tbtn(<s>S</s>, tx('Tachado'), () => toggle('st'), as.st)}
        {tbtn(
          <span className="pl-color-ico" style={{ '--sw': as.c || 'currentColor' }}>
            A
          </span>,
          tx('Cor do texto'),
          (e) => openMenu('color', e)
        )}
        {tbtn(<span className="pl-fill-ico" style={{ '--sw': as.bg || 'transparent' }} />, tx('Cor de preenchimento'), (e) => openMenu('fill', e))}
        {tbtn('▦', tx('Bordas'), (e) => openMenu('borders', e))}
        <span className="pl-sep" />
        {tbtn('⫷', tx('Alinhar à esquerda'), () => setStyle({ al: 'left' }), as.al === 'left')}
        {tbtn('☰', tx('Centralizar'), () => setStyle({ al: 'center' }), as.al === 'center')}
        {tbtn('⫸', tx('Alinhar à direita'), () => setStyle({ al: 'right' }), as.al === 'right')}
        {tbtn('↵', tx('Quebrar texto (várias linhas)'), () => toggle('wrap'), as.wrap)}
        <span className="pl-sep" />
        {tbtn('☑', tx('Caixa de seleção'), () => {
          const on = !as.chk;
          forRange((cur) => ({ ...cur, v: on ? (cur.v === 'VERDADEIRO' ? cur.v : 'FALSO') : cur.v, s: { ...(cur.s || {}), chk: on || undefined, al: on ? 'center' : (cur.s || {}).al } }));
        }, as.chk)}
        {tbtn('🎨', tx('Colorir se… (cores automáticas)'), (e) => openMenu('rules', e))}
        {tbtn('Σ ▾', tx('Funções (SOMA, MÉDIA, SE…)'), (e) => openMenu('fx', e), false, 'wide')}
        {tbtn('A→Z', tx('Ordenar de A a Z (pela coluna da célula)'), () => sortBy('asc'), false, 'wide')}
        {tbtn('Z→A', tx('Ordenar de Z a A'), () => sortBy('desc'), false, 'wide')}
        {tbtn('🧹', tx('Limpar a formatação'), clearFormat)}
      </div>

      {/* ---------- barra de fórmula ---------- */}
      <div className="pl-fbar">
        <input
          className="pl-namebox"
          value={nameBox}
          onChange={(e) => setNameBox(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            const r = parseRange(nameBox);
            if (r) setSel({ r: r.r1, c: r.c1, r2: r.r2, c2: r.c2 });
            focusGhost();
          }}
          aria-label={tx('Célula')}
          title={tx('Digite um endereço (ex.: B5 ou A1:C10) e Enter')}
        />
        <span className="pl-fx">{tx('fx')}</span>
        <input
          className="pl-finput"
          value={barValue}
          onFocus={() => !editing && setEditing({ r: sel.r, c: sel.c, value: String(rawOf(sel.r, sel.c) ?? ''), typed: false })}
          onChange={(e) => setEditing((ed) => ({ ...(ed || { r: sel.r, c: sel.c }), value: e.target.value }))}
          onKeyDown={onEditKey}
          onBlur={(e) => {
            if (e.relatedTarget && e.relatedTarget.classList.contains('pl-editor')) return;
            if (editing) finishEdit();
          }}
          placeholder={tx('Escreva um valor ou uma fórmula (ex.: =SOMA(A1:A10))')}
          spellCheck={false}
        />
      </div>

      {/* ---------- grade ---------- */}
      <div className="pl-grid" ref={gridRef}>
        <table className="pl-table">
          <colgroup>
            <col style={{ width: 46 }} />
            {Array.from({ length: sheet.cols }, (_, c) => (
              <col key={c} style={{ width: colW(c) }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="pl-corner" onPointerDown={(e) => (e.preventDefault(), setSel({ r: 0, c: 0, r2: sheet.rows - 1, c2: sheet.cols - 1 }), focusGhost())} title={tx('Selecionar tudo')} />
              {Array.from({ length: sheet.cols }, (_, c) => (
                <th
                  key={c}
                  className={`pl-colh ${c >= rg.c1 && c <= rg.c2 ? 'in-sel' : ''}`}
                  onPointerDown={(e) => {
                    if (e.target.classList.contains('pl-col-resize')) return;
                    e.preventDefault();
                    if (e.button === 2) {
                      if (!(c >= rg.c1 && c <= rg.c2 && rg.r1 === 0 && rg.r2 === sheet.rows - 1)) setSel({ r: 0, c, r2: sheet.rows - 1, c2: c });
                      return;
                    }
                    if (e.shiftKey) setSel((s) => ({ ...s, r: 0, r2: sheet.rows - 1, c2: c }));
                    else setSel({ r: 0, c, r2: sheet.rows - 1, c2: c });
                    focusGhost();
                  }}
                  onContextMenu={(e) => setMenu({ kind: 'cell', x: e.clientX, y: e.clientY })}
                >
                  {colName(c)}
                  <span className="pl-col-resize" onPointerDown={(e) => startColResize(e, c)} title={tx('Arraste para mudar a largura')} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: sheet.rows }, (_, r) => (
              <tr key={r} style={{ height: ROW_H }}>
                <th
                  className={`pl-rowh ${r >= rg.r1 && r <= rg.r2 ? 'in-sel' : ''}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (e.button === 2) {
                      if (!(r >= rg.r1 && r <= rg.r2 && rg.c1 === 0 && rg.c2 === sheet.cols - 1)) setSel({ r, c: 0, r2: r, c2: sheet.cols - 1 });
                      return;
                    }
                    if (e.shiftKey) setSel((s) => ({ ...s, c: 0, c2: sheet.cols - 1, r2: r }));
                    else setSel({ r, c: 0, r2: r, c2: sheet.cols - 1 });
                    focusGhost();
                  }}
                  onContextMenu={(e) => setMenu({ kind: 'cell', x: e.clientX, y: e.clientY })}
                >
                  {r + 1}
                </th>
                {Array.from({ length: sheet.cols }, (_, c) => renderCell(r, c))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pl-more">
          <button type="button" onClick={() => updateSheet((s) => ({ ...s, rows: s.rows + 100 }))}>
            {tx('＋ 100 linhas')}
          </button>
          <button type="button" onClick={() => updateSheet((s) => ({ ...s, cols: s.cols + 5 }))}>
            {tx('＋ 5 colunas')}
          </button>
        </div>
        {/* contorno da seleção + quadradinho de preencher */}
        <SelectionBox gridRef={gridRef} rg={rg} sheet={sheet} colW={colW} showFill={fillHandle} onFillDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          fillDrag.current = { target: null };
        }} />
        {editing && (
          <CellEditor
            gridRef={gridRef}
            editing={editing}
            style={(cellOf(editing.r, editing.c) || {}).s || {}}
            editRef={editRef}
            onChange={(v) => setEditing((ed) => ({ ...ed, value: v }))}
            onKeyDown={onEditKey}
            onBlur={(e) => {
              if (e.relatedTarget && (e.relatedTarget.classList.contains('pl-finput') || e.relatedTarget.closest('.pl-pop'))) return;
              finishEdit();
            }}
          />
        )}
      </div>

      {/* ---------- abas ---------- */}
      <div className="pl-tabs">
        <button type="button" className="pl-tab-add" onClick={addSheet} title={tx('Nova aba')}>
          ＋
        </button>
        {book.sheets.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`pl-tab ${s.id === sheet.id ? 'on' : ''}`}
            onClick={() => {
              setBook((b) => ({ ...b, active: s.id }));
              setSel({ r: 0, c: 0, r2: 0, c2: 0 });
            }}
            onDoubleClick={() => renameSheet(s)}
            onContextMenu={(e) => {
              e.preventDefault();
              setMenu({ kind: 'tab', x: e.clientX, y: e.clientY - 80, sheet: s });
            }}
            title={tx('Duplo clique: renomear · botão direito: mais opções')}
          >
            {s.name}
          </button>
        ))}
        <span className="pl-status">
          {(() => {
            // soma/média da seleção, como no Google Planilhas
            if (rg.r1 === rg.r2 && rg.c1 === rg.c2) return null;
            let n = 0;
            let sum = 0;
            let cnt = 0;
            for (let r = rg.r1; r <= Math.min(rg.r2, rg.r1 + 2000); r += 1)
              for (let c = rg.c1; c <= rg.c2; c += 1) {
                const v = valueAt(r, c);
                if (v !== '') cnt += 1;
                if (typeof v === 'number') {
                  n += 1;
                  sum += v;
                }
              }
            return n ? tx('Soma: {v1} · Média: {v2} · Contagem: {v3}', { v1: formatValue(sum), v2: formatValue(Math.round((sum / n) * 100) / 100), v3: cnt }) : cnt ? tx('Contagem: {v1}', { v1: cnt }) : null;
          })()}
        </span>
      </div>

      {/* teclado: campo escondido (as teclas ficam só na planilha) */}
      <textarea
        ref={ghostRef}
        className="pl-ghost"
        aria-label={tx('Planilha')}
        onKeyDown={onGhostKey}
        onCopy={(e) => doCopy(e)}
        onCut={(e) => {
          doCopy(e, true);
        }}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text/plain');
          if (!text) return;
          e.preventDefault();
          pasteText(text);
        }}
        // letras que chegam como "texto digitado" (acentos, celular, IME): também escrevem na célula
        onInput={(e) => {
          const t = e.currentTarget.value;
          e.currentTarget.value = '';
          if (!t) return;
          if (editing) setEditing((ed) => ({ ...ed, value: ed.value + t }));
          else startEdit(sel.r, sel.c, t);
        }}
        defaultValue=""
      />

      {/* ---------- menus ---------- */}
      {menu && menu.kind === 'presets' && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={420} className="pl-presets">
          <div className="pl-pop-title">{tx('Estilos prontos · aplica na área escolhida (uma célula: a tabela em volta dela)')}</div>
          <div className="pl-preset-grid">
            {STYLE_PRESETS.map((p) => (
              <button key={p.id} type="button" className="pl-preset" onClick={() => applyPreset(p)}>
                <PresetPreview p={p} />
                <span>{tx(p.name)}</span>
              </button>
            ))}
          </div>
        </Pop>
      )}
      {menu && menu.kind === 'numfmt' && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={250}>
          {NUMBER_FORMATS.map(([id, name, ex]) => (
            <button key={id} type="button" className={`pl-pop-row ${(as.fmt || 'auto') === id ? 'on' : ''}`} onClick={() => (setStyle({ fmt: id === 'auto' ? null : id, dec: null }), setMenu(null))}>
              <span>{tx(name)}</span>
              <small>{tx(ex)}</small>
            </button>
          ))}
        </Pop>
      )}
      {menu && (menu.kind === 'color' || menu.kind === 'fill') && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={236}>
          <div className="pl-pop-title">{menu.kind === 'color' ? tx('Cor do texto') : tx('Cor de preenchimento')}</div>
          <Palette
            onPick={(c) => (setStyle(menu.kind === 'color' ? { c } : { bg: c }), setMenu(null))}
            onClear={() => (setStyle(menu.kind === 'color' ? { c: null } : { bg: null }), setMenu(null))}
            clearLabel={tx(menu.kind === 'color' ? 'Cor normal' : 'Sem cor')}
          />
        </Pop>
      )}
      {menu && menu.kind === 'borders' && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={200}>
          <button type="button" className="pl-pop-row" onClick={() => (setBorders('all'), setMenu(null))}>
            {tx('▦ Todas as bordas')}
          </button>
          <button type="button" className="pl-pop-row" onClick={() => (setBorders('outer'), setMenu(null))}>
            {tx('▢ Só o contorno')}
          </button>
          <button type="button" className="pl-pop-row" onClick={() => (setBorders('none'), setMenu(null))}>
            {tx('⬚ Sem bordas')}
          </button>
        </Pop>
      )}
      {menu && menu.kind === 'fx' && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={340}>
          <div className="pl-pop-title">{tx('Funções · clique para pôr na célula')} {addr(sel.r, sel.c)}</div>
          <div className="pl-fx-list">
            {FUNCTION_LIST.map(([name, desc, ex]) => (
              <button
                key={name}
                type="button"
                className="pl-pop-row"
                onClick={() => {
                  setMenu(null);
                  // seleção com mais de uma célula: SOMA/MÉDIA… já usa ela
                  const area = rg.r1 !== rg.r2 || rg.c1 !== rg.c2 ? rangeName(rg) : '';
                  startEdit(sel.r, sel.c, area && ['SOMA', 'MÉDIA', 'MÍNIMO', 'MÁXIMO', 'CONT.VALORES'].includes(name) ? `=${name}(${area})` : `=${name}(`);
                }}
              >
                <span>
                  <b>{tx(name)}</b> · {tx(desc)}
                </span>
                <small>{tx(ex)}</small>
              </button>
            ))}
          </div>
        </Pop>
      )}
      {menu && menu.kind === 'rules' && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={320}>
          <div className="pl-pop-title">{tx('Colorir se… · na área')} {rangeName(rg)}</div>
          <div className="pl-rule-form">
            <select value={ruleDraft.op} onChange={(e) => setRuleDraft((d) => ({ ...d, op: e.target.value }))}>
              {RULE_OPS.map(([id, name]) => (
                <option key={id} value={id}>
                  {tx(name)}
                </option>
              ))}
            </select>
            {!['empty', 'notempty', 'true'].includes(ruleDraft.op) && <input value={ruleDraft.a} onChange={(e) => setRuleDraft((d) => ({ ...d, a: e.target.value }))} placeholder={tx('valor')} />}
            {ruleDraft.op === 'between' && <input value={ruleDraft.b} onChange={(e) => setRuleDraft((d) => ({ ...d, b: e.target.value }))} placeholder="e" />}
          </div>
          <div className="pl-rule-colors">
            {[
              ['#e6f4ea', '#137333', 'Verde'],
              ['#fef7e0', '#b06000', 'Amarelo'],
              ['#fce8e6', '#c5221f', 'Vermelho'],
              ['#e8f0fe', '#1967d2', 'Azul'],
              ['#f3e8fd', '#8430ce', 'Roxo']
            ].map(([bg, c, name]) => (
              <button key={name} type="button" className={ruleDraft.bg === bg ? 'on' : ''} style={{ background: bg, color: c }} onClick={() => setRuleDraft((d) => ({ ...d, bg, c }))}>
                {tx(name)}
              </button>
            ))}
          </div>
          <button type="button" className="pl-rule-add" onClick={addRule}>
            {tx('＋ Adicionar regra')}
          </button>
          {(sheet.rules || []).length > 0 && <div className="pl-pop-title">{tx('Regras desta aba')}</div>}
          {(sheet.rules || []).map((ru, i) => (
            <div key={i} className="pl-rule-item" style={{ background: ru.bg, color: ru.c }}>
              <span>
                {ru.range} · {tx((RULE_OPS.find((o) => o[0] === ru.op) || [, ru.op])[1])} {ru.a ?? ''}
                {ru.op === 'between' ? ` e ${ru.b}` : ''}
              </span>
              <button type="button" onClick={() => removeRule(i)} title={tx('Tirar a regra')}>
                ✕
              </button>
            </div>
          ))}
        </Pop>
      )}
      {menu && menu.kind === 'cell' && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={230}>
          <button type="button" className="pl-pop-row" onClick={() => (doCopy(null, true), setMenu(null))}>
            {tx('✂ Recortar')} <small>{tx('Ctrl+X')}</small>
          </button>
          <button type="button" className="pl-pop-row" onClick={() => (doCopy(null), setMenu(null))}>
            {tx('⧉ Copiar')} <small>{tx('Ctrl+C')}</small>
          </button>
          <button
            type="button"
            className="pl-pop-row"
            onClick={async () => {
              setMenu(null);
              try {
                const t = await navigator.clipboard.readText();
                if (t) pasteText(t);
              } catch {
                if (clip.current) pasteText(clip.current.text);
              }
            }}
          >
            {tx('📋 Colar')} <small>{tx('Ctrl+V')}</small>
          </button>
          <span className="pl-pop-sep" />
          <button type="button" className="pl-pop-row" onClick={() => (insertRows(rg.r1, rg.r2 - rg.r1 + 1), setMenu(null))}>
            {tx('Inserir')} {rg.r2 - rg.r1 + 1} {tx('linha(s) acima')}
          </button>
          <button type="button" className="pl-pop-row" onClick={() => (insertRows(rg.r2 + 1, rg.r2 - rg.r1 + 1), setMenu(null))}>
            {tx('Inserir')} {rg.r2 - rg.r1 + 1} {tx('linha(s) abaixo')}
          </button>
          <button type="button" className="pl-pop-row" onClick={() => (insertCols(rg.c1, rg.c2 - rg.c1 + 1), setMenu(null))}>
            {tx('Inserir coluna(s) à esquerda')}
          </button>
          <button type="button" className="pl-pop-row" onClick={() => (insertCols(rg.c2 + 1, rg.c2 - rg.c1 + 1), setMenu(null))}>
            {tx('Inserir coluna(s) à direita')}
          </button>
          <span className="pl-pop-sep" />
          <button type="button" className="pl-pop-row danger" onClick={() => (deleteRows(), setMenu(null))}>
            {tx('Excluir linha(s)')} {rg.r1 + 1}
            {rg.r2 > rg.r1 ? `–${rg.r2 + 1}` : ''}
          </button>
          <button type="button" className="pl-pop-row danger" onClick={() => (deleteCols(), setMenu(null))}>
            {tx('Excluir coluna(s)')} {colName(rg.c1)}
            {rg.c2 > rg.c1 ? `–${colName(rg.c2)}` : ''}
          </button>
          <button type="button" className="pl-pop-row" onClick={() => (clearRange(), setMenu(null))}>
            {tx('Limpar o conteúdo')} <small>{tx('Delete')}</small>
          </button>
          <span className="pl-pop-sep" />
          <button type="button" className="pl-pop-row" onClick={() => (sortBy('asc'), setMenu(null))}>
            {tx('Ordenar A → Z')}
          </button>
          <button type="button" className="pl-pop-row" onClick={() => (sortBy('desc'), setMenu(null))}>
            {tx('Ordenar Z → A')}
          </button>
        </Pop>
      )}
      {menu && menu.kind === 'tab' && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={190}>
          <button type="button" className="pl-pop-row" onClick={() => (setMenu(null), renameSheet(menu.sheet))}>
            {tx('✎ Renomear')}
          </button>
          <button
            type="button"
            className="pl-pop-row"
            onClick={() => {
              setMenu(null);
              const copy = { ...JSON.parse(JSON.stringify(menu.sheet)), id: uid('sh'), name: tx('{v1} (cópia)', { v1: menu.sheet.name }) };
              setBook((b) => ({ ...b, sheets: [...b.sheets, copy], active: copy.id }));
            }}
          >
            {tx('⧉ Duplicar')}
          </button>
          {book.sheets.length > 1 && (
            <button type="button" className="pl-pop-row danger" onClick={() => (setMenu(null), deleteSheet(menu.sheet))}>
              {tx('🗑 Apagar a aba')}
            </button>
          )}
        </Pop>
      )}
      {menu && menu.kind === 'books' && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={270}>
          <div className="pl-pop-title">{tx('Suas planilhas')}</div>
          {data.books.map((b) => (
            <div key={b.id} className={`pl-book-row ${b.id === book.id ? 'on' : ''}`}>
              <button
                type="button"
                className="pl-book-open"
                onClick={() => {
                  setData((d) => ({ ...d, activeId: b.id }));
                  past.current = [];
                  future.current = [];
                  setSel({ r: 0, c: 0, r2: 0, c2: 0 });
                  setMenu(null);
                }}
              >
                📊 {b.name}
              </button>
              <button type="button" className="pl-book-act" title={tx('Renomear')} onClick={() => (setMenu(null), renameBook(b))}>
                ✎
              </button>
              <button type="button" className="pl-book-act danger" title={tx('Apagar')} onClick={() => (setMenu(null), deleteBook(b))}>
                🗑
              </button>
            </div>
          ))}
          <button type="button" className="pl-pop-row pl-new-row" onClick={(e) => openMenu('new', e)}>
            {tx('＋ Nova planilha')}
          </button>
        </Pop>
      )}
      {menu && menu.kind === 'new' && (
        <Pop anchor={menu} onClose={() => setMenu(null)} width={320}>
          <div className="pl-pop-title">{tx('Nova planilha · em branco ou com um exemplo pronto')}</div>
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" className="pl-pop-row pl-tpl" onClick={() => newPlanilha(t)}>
              <span className="pl-tpl-ico">{t.icon}</span>
              <span>
                <b>{tx(t.name)}</b>
                <small>{tx(t.desc)}</small>
              </span>
            </button>
          ))}
        </Pop>
      )}

      {!embedded && !isMobile && view !== 'full' && (
        <>
          <span className="fw-resize br" onPointerDown={(e) => startWinDrag(e, 'br')} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
          <span className="fw-resize tr" onPointerDown={(e) => startWinDrag(e, 'tr')} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
        </>
      )}
    </div>
  );
}

// contorno azul da seleção (por cima da grade) + quadradinho de preencher
function SelectionBox({ gridRef, rg, sheet, colW, showFill, onFillDown }) {
  const [box, setBox] = useState(null);
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const a = grid.querySelector(`[data-cell="${rg.r1}-${rg.c1}"]`);
    const b = grid.querySelector(`[data-cell="${rg.r2}-${rg.c2}"]`);
    if (!a || !b) return setBox(null);
    setBox({ left: a.offsetLeft, top: a.offsetTop, width: b.offsetLeft + b.offsetWidth - a.offsetLeft, height: b.offsetTop + b.offsetHeight - a.offsetTop });
  }, [gridRef, rg.r1, rg.r2, rg.c1, rg.c2, sheet, colW]);
  if (!box) return null;
  return (
    <div className="pl-selbox" style={box}>
      {showFill && <span className="pl-fill" onPointerDown={onFillDown} title={tx('Arraste para preencher')} />}
    </div>
  );
}

// caixa de escrever em cima da célula
function CellEditor({ gridRef, editing, style, editRef, onChange, onKeyDown, onBlur }) {
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const el = gridRef.current && gridRef.current.querySelector(`[data-cell="${editing.r}-${editing.c}"]`);
    if (el) setPos({ left: el.offsetLeft, top: el.offsetTop, minWidth: el.offsetWidth, minHeight: el.offsetHeight });
  }, [gridRef, editing.r, editing.c]);
  // pega o foco assim que aparece (as próximas teclas já entram aqui)
  useLayoutEffect(() => {
    const el = editRef.current;
    if (el && document.activeElement !== el && !(document.activeElement && document.activeElement.classList.contains('pl-finput'))) {
      el.focus();
      const n = el.value.length;
      el.setSelectionRange(n, n);
    }
  }, [pos, editRef]);
  if (!pos) return null;
  return (
    <textarea
      ref={editRef}
      className="pl-editor"
      style={{ ...pos, fontWeight: style.b ? 700 : undefined, fontStyle: style.i ? 'italic' : undefined, fontSize: style.fs ? `${style.fs}px` : undefined, textAlign: style.al }}
      value={editing.value}
      onChange={(e) => {
        onChange(e.target.value);
        // cresce junto com o texto
        e.target.style.width = 'auto';
        e.target.style.width = `${Math.max(pos.minWidth, e.target.scrollWidth + 4)}px`;
      }}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      spellCheck={false}
      rows={1}
    />
  );
}
