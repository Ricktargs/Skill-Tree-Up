import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sanitizeHtml } from '../arvore/lib/html.js';
import { pagelinkHtml } from './store.js';
import { putMedia, shrinkImage, useMediaUrl } from '../../shared/mediaStore.js';
import { askText } from '../../shared/Dialog.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import { tx } from '../../i18n/index.jsx';

// =========================================================
// PRESSETS — modelos de nota do editor de notas
// Cada presset diz: para qual pasta a nota vai, como nasce o título,
// o texto inicial, as tags, o emoji, se já nasce neurônio e a data/hora.
// Marcadores aceitos no título e no texto: {data} {hora} {semana} ...
// =========================================================

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = (n) => String(n).padStart(2, '0');

export const TOKENS = [
  ['{data}', 'data (19/11/2026)'],
  ['{hora}', 'hora (14:30)'],
  ['{semana}', 'dia da semana'],
  ['{dia}', 'dia'],
  ['{mes}', 'mês (número)'],
  ['{mes-nome}', 'mês por extenso'],
  ['{ano}', 'ano'],
  ['{data-iso}', 'data (2026-11-19)'],
  ['{n}', 'número da nota (1, 2, 3…)'],
  ['{pasta}', 'nome da pasta']
];

export const emptyPreset = () => ({
  name: 'Novo presset',
  emoji: '📋',
  folderId: null,
  title: tx('{data} — '),
  content: '',
  tags: [],
  asNeuron: false,
  dateOffset: 0, // dias a partir de hoje (1 = amanhã, -1 = ontem)
  time: '', // hora fixa "HH:MM" (vazio = hora de agora)
  openAfter: true,
  pages: [] // páginas (+Pag) que já nascem com a nota: [{ title }]
});

// Data/hora que o presset usa
const presetDate = (p, now = new Date()) => {
  const d = new Date(now);
  d.setDate(d.getDate() + (Number(p.dateOffset) || 0));
  if (/^\d{1,2}:\d{2}$/.test(p.time || '')) {
    const [h, m] = p.time.split(':').map(Number);
    d.setHours(h, m, 0, 0);
  }
  return d;
};

export const fillTokens = (text, p, ctx = {}) => {
  const d = presetDate(p, ctx.now);
  const map = {
    '{data}': `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
    '{hora}': `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    '{semana}': tx(WEEKDAYS[d.getDay()]),
    '{dia}': pad(d.getDate()),
    '{mes}': pad(d.getMonth() + 1),
    '{mes-nome}': tx(MONTHS[d.getMonth()]),
    '{ano}': String(d.getFullYear()),
    '{data-iso}': `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    '{n}': String(ctx.n || 1),
    '{pasta}': ctx.folderName || ''
  };
  return String(text || '').replace(/\{[a-z-]+\}/gi, (k) => (k.toLowerCase() in map ? map[k.toLowerCase()] : k));
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Texto simples do presset -> HTML do editor
//  # Título   - item   - [ ] tarefa   > citação   (linha em branco separa)
export const templateToHtml = (text) => {
  const out = [];
  let list = null; // { tag, cls, items }
  const flush = () => {
    if (!list) return;
    out.push(`<ul${list.cls ? ` class="${list.cls}"` : ''}>${list.items.join('')}</ul>`);
    list = null;
  };
  String(text || '')
    .split('\n')
    .forEach((raw) => {
      const line = raw.replace(/\s+$/, '');
      const task = line.match(/^\s*[-*]\s*\[( |x|X)?\]\s*(.*)$/);
      const item = !task && line.match(/^\s*[-*]\s+(.*)$/);
      if (task) {
        if (!list || list.cls !== 'checklist') flush();
        if (!list) list = { cls: 'checklist', items: [] };
        list.items.push(`<li data-checked="${task[1] && task[1] !== ' ' ? 'true' : 'false'}">${esc(task[2]) || '<br>'}</li>`);
        return;
      }
      if (item) {
        if (!list || list.cls) flush();
        if (!list) list = { cls: '', items: [] };
        list.items.push(`<li>${esc(item[1])}</li>`);
        return;
      }
      flush();
      if (!line.trim()) return;
      if (/^#{1,3}\s+/.test(line)) out.push(`<h3>${esc(line.replace(/^#{1,3}\s+/, ''))}</h3>`);
      else if (/^>\s?/.test(line)) out.push(`<blockquote>${esc(line.replace(/^>\s?/, ''))}</blockquote>`);
      else out.push(`<p>${esc(line)}</p>`);
    });
  flush();
  return out.join('');
};

// Cria a nota seguindo o presset
export function createFromPreset(store, preset) {
  const folderOk = preset.folderId && store.folders.some((f) => f.id === preset.folderId);
  const folderId = folderOk ? preset.folderId : null;
  const folderName = folderOk ? store.folders.find((f) => f.id === folderId).name : '';
  const n = store.notes.filter((x) => x.presetId === preset.id).length + 1;
  const ctx = { n, folderName, now: new Date() };
  const note = store.addNote({
    isNeuron: Boolean(preset.asNeuron),
    folderId,
    title: fillTokens(preset.title, preset, ctx).trim() || preset.name,
    content: typeof preset.contentHtml === 'string' ? sanitizeHtml(fillTokens(preset.contentHtml, preset, ctx)) : templateToHtml(fillTokens(preset.content, preset, ctx)),
    cover: preset.cover || null,
    avatar: preset.avatar || null,
    color: preset.color || null,
    tags: (preset.tags || []).map((t) => fillTokens(t, preset, ctx).trim().toLowerCase()).filter(Boolean),
    emoji: preset.emoji || null,
    presetId: preset.id,
    order: -Math.round(Date.now() / 1000) // entra no topo da pasta (a mais nova primeiro)
  });
  // páginas próprias do presset: nascem dentro da nota. O link entra onde está
  // o marcador {pagina-N} no texto inicial; sem marcador, vai para o fim do texto.
  const pages = (preset.pages || []).map((pg, i) => ({ n: i + 1, title: fillTokens(pg.title || '', preset, ctx).trim() }));
  let content = note.content || '';
  let tail = '';
  let changed = false;
  if (store.addPage) {
    pages.forEach(({ n, title }) => {
      const mark = new RegExp(`\\{pagina-${n}\\}`, 'gi');
      if (!title) {
        // página sem nome: o marcador some
        if (mark.test(content)) {
          content = content.replace(mark, '');
          changed = true;
        }
        return;
      }
      const link = `📄 ${pagelinkHtml(store.addPage(note.id, { title }))}`;
      if (mark.test(content)) content = content.replace(mark, link);
      else tail += `<p>${link}</p>`;
      changed = true;
    });
  }
  // marcadores de páginas que não existem mais
  if (/\{pagina-\d+\}/i.test(content)) {
    content = content.replace(/\{pagina-\d+\}/gi, '');
    changed = true;
  }
  if (changed) store.updateNote(note.id, { content: `${content}${tail}` });
  return note;
}

// Põe um texto (token ou marcador de página) onde está o cursor do texto inicial
const insertAtCursor = (tk, set) => {
  const area = document.querySelector('.np-preset-window .np-rt-area');
  const sel = window.getSelection();
  if (area && sel && sel.rangeCount && area.contains(sel.anchorNode)) document.execCommand('insertText', false, tk);
  else if (area) {
    area.focus();
    const r = document.createRange();
    r.selectNodeContents(area);
    r.collapse(false);
    sel.removeAllRanges();
    sel.addRange(r);
    document.execCommand('insertText', false, tk);
  }
  if (area) set({ contentHtml: sanitizeHtml(area.innerHTML) });
};

// Caminho da pasta ("Estudos / Inglês") para as listas de escolha
export const folderPaths = (folders) => {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const path = (f) => {
    const parts = [];
    let cur = f;
    let guard = 0;
    while (cur && guard++ < 20) {
      parts.unshift(cur.name);
      cur = byId.get(cur.parentId);
    }
    return parts.join(' / ');
  };
  return folders.map((f) => ({ id: f.id, label: path(f) })).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
};

const EMOJI_CHOICES = ['📋', '📝', '📅', '🗓️', '☀️', '🌙', '📚', '🧠', '💡', '🎯', '✅', '💼', '🏋️', '🍎', '💰', '🎵', '✈️', '❤️', '🔥', '⭐'];

// ---------- Texto do presset com a barra de formatação completa ----------
const BLOCK_OPTS = [
  ['p', 'Parágrafo'],
  ['h1', 'Título 1'],
  ['h2', 'Título 2'],
  ['h3', 'Título 3'],
  ['blockquote', 'Citação'],
  ['pre', 'Código']
];
const INK = ['#e5484d', '#f76b15', '#e2a336', '#30a46c', '#0090ff', '#8e4ec6', '#d6409f', '#8b8d98'];
const MARK = ['#fde68a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa', '#e9d5ff'];

// foto entra no texto do presset do mesmo jeito que nas notas (moldura com tamanho)
const isImgFile = (f) => Boolean(f) && (/^image\//.test(f.type || '') || /\.(png|jpe?g|gif|webp|bmp|avif)$/i.test(f.name || ''));
const imageToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(r.error);
    r.onload = () => {
      if (/gif/i.test(file.type) && file.size < 1.2 * 1024 * 1024) return resolve(r.result);
      const img = new Image();
      img.onerror = () => reject(new Error(tx('imagem inválida')));
      img.onload = () => {
        const k = Math.min(1, 1400 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(/png|webp/i.test(file.type) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });

function RichPresetText({ html, onChange }) {
  const ref = useRef(null);
  const fileRef = useRef(null);
  const savedRange = useRef(null);
  const [fig, setFig] = useState(null); // foto escolhida: { el }
  const [, setTick] = useState(0);
  const [pal, setPal] = useState(null); // 'ink' | 'mark'
  // rolou a janela: os cantinhos da foto acompanham
  useEffect(() => {
    if (!fig) return undefined;
    const on = () => setTick((n) => n + 1);
    window.addEventListener('scroll', on, true);
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on, true);
      window.removeEventListener('resize', on);
    };
  }, [fig]);
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = sanitizeHtml(html);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const changed = () => ref.current && onChange(sanitizeHtml(ref.current.innerHTML));
  const cmd = (name, value = null) => {
    ref.current?.focus();
    document.execCommand(name, false, value);
    changed();
  };
  const insertHtml = (h) => cmd('insertHTML', h);
  // ---------- fotos ----------
  const keepCaret = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && ref.current && ref.current.contains(sel.anchorNode)) savedRange.current = sel.getRangeAt(0).cloneRange();
  };
  const insertImages = async (files, at = null) => {
    const list = [...(files || [])].filter(isImgFile);
    if (!list.length) return;
    ref.current?.focus();
    const sel = window.getSelection();
    const range = at || savedRange.current;
    if (range && sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
    for (const f of list) {
      try {
        const src = await imageToDataUrl(f);
        document.execCommand('insertHTML', false, `<figure class="nr-fig" data-align="center" style="width: 70%"><img src="${src}" alt=""></figure><p><br></p>`);
      } catch {
        /* não deu para ler */
      }
    }
    changed();
  };
  const figDo = (action, value) => {
    const f = fig && fig.el;
    if (!f || !f.isConnected) return;
    if (action === 'align') f.dataset.align = value;
    else if (action === 'grow') {
      const now = parseInt(f.style.width, 10) || 70;
      f.style.width = `${Math.max(15, Math.min(100, now + value))}%`;
    } else if (action === 'delete') {
      f.remove();
      setFig(null);
      changed();
      return;
    }
    changed();
    setTick((n) => n + 1);
  };
  // cantinho: arrasta para aumentar/diminuir (em % da largura do texto)
  const startFigResize = (e, side) => {
    e.preventDefault();
    e.stopPropagation();
    const f = fig && fig.el;
    if (!f) return;
    const area = ref.current.getBoundingClientRect();
    const start = f.getBoundingClientRect();
    const sx = e.clientX;
    const move = (ev) => {
      const dx = (ev.clientX - sx) * (side === 'left' ? -1 : 1);
      const pct = ((start.width + dx) / area.width) * 100;
      f.style.width = `${Math.max(15, Math.min(100, Math.round(pct)))}%`;
      setTick((n) => n + 1);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      changed();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const checklist = () => insertHtml('<ul class="checklist"><li data-checked="false">Tarefa</li></ul><p><br></p>');
  const link = async () => {
    const sel = window.getSelection();
    const range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    const url = await askText({ title: tx('Link'), message: tx('Endereço do link'), value: 'https://' });
    if (!url || /^javascript:/i.test(url)) return;
    ref.current?.focus();
    if (range) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
    if (sel && !sel.isCollapsed) cmd('createLink', url);
    else insertHtml(`<a href="${url.replace(/"/g, '&quot;')}" target="_blank" rel="noopener">${url.replace(/</g, '&lt;')}</a>&nbsp;`);
  };
  const B = ({ title, onClick, children, cls = '' }) => (
    <button type="button" className={`np-rt-btn ${cls}`} title={title} aria-label={title} onClick={onClick}>
      {children}
    </button>
  );
  return (
    <div className="np-rt">
      <div className="np-rt-bar" onMouseDown={(e) => e.target.closest('button') && e.preventDefault()}>
        <select className="np-rt-select" defaultValue="" onChange={(e) => (cmd('formatBlock', e.target.value), (e.target.value = ''))} title={tx('Estilo do bloco')}>
          <option value="" disabled>
            {tx('Estilo…')}
          </option>
          {BLOCK_OPTS.map(([v, l]) => (
            <option key={v} value={v}>
              {tx(l)}
            </option>
          ))}
        </select>
        <B title={tx('Negrito (Ctrl+B)')} onClick={() => cmd('bold')} cls="b">
          B
        </B>
        <B title={tx('Itálico (Ctrl+I)')} onClick={() => cmd('italic')} cls="i">
          I
        </B>
        <B title={tx('Sublinhado (Ctrl+U)')} onClick={() => cmd('underline')} cls="u">
          U
        </B>
        <B title={tx('Riscado')} onClick={() => cmd('strikeThrough')} cls="s">
          S
        </B>
        <span className="np-rt-sep" />
        <B title={tx('Cor do texto')} onClick={() => setPal(pal === 'ink' ? null : 'ink')} cls={pal === 'ink' ? 'on' : ''}>
          <span style={{ borderBottom: '3px solid #e5484d' }}>A</span>
        </B>
        <B title={tx('Marca-texto')} onClick={() => setPal(pal === 'mark' ? null : 'mark')} cls={pal === 'mark' ? 'on' : ''}>
          🖍
        </B>
        <span className="np-rt-sep" />
        <B title={tx('Lista')} onClick={() => cmd('insertUnorderedList')}>
          •
        </B>
        <B title={tx('Lista numerada')} onClick={() => cmd('insertOrderedList')}>
          1.
        </B>
        <B title={tx('Lista de tarefas')} onClick={checklist}>
          ☐
        </B>
        <span className="np-rt-sep" />
        <B title={tx('Alinhar à esquerda')} onClick={() => cmd('justifyLeft')}>
          ⇤
        </B>
        <B title={tx('Centralizar')} onClick={() => cmd('justifyCenter')}>
          ↔
        </B>
        <B title={tx('Alinhar à direita')} onClick={() => cmd('justifyRight')}>
          ⇥
        </B>
        <span className="np-rt-sep" />
        <B title={tx('Link')} onClick={link}>
          🔗
        </B>
        <B title={tx('Linha')} onClick={() => insertHtml('<hr><p><br></p>')}>
          ―
        </B>
        <B
          title={tx('Imagem (ou cole com Ctrl+V / arraste do PC para o texto)')}
          onClick={() => {
            keepCaret();
            fileRef.current && fileRef.current.click();
          }}
        >
          🖼
        </B>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = [...(e.target.files || [])];
            e.target.value = '';
            insertImages(files);
          }}
        />
        <B title={tx('Limpar formatação')} onClick={() => (cmd('removeFormat'), cmd('formatBlock', 'p'))}>
          ⌫
        </B>
      </div>
      {pal && (
        <div className="np-rt-pal">
          {(pal === 'ink' ? INK : MARK).map((c) => (
            <button
              key={c}
              type="button"
              style={{ background: c }}
              title={c}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                cmd(pal === 'ink' ? 'foreColor' : 'hiliteColor', c);
                setPal(null);
              }}
            />
          ))}
          <button
            type="button"
            className="np-rt-none"
            title={tx('Sem cor')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              cmd(pal === 'ink' ? 'foreColor' : 'hiliteColor', pal === 'ink' ? 'inherit' : 'transparent');
              setPal(null);
            }}
          >
            ✕
          </button>
        </div>
      )}
      {fig && fig.el.isConnected && (
        <div className="np-rt-figbar nr-fig-bar" onMouseDown={(e) => e.preventDefault()}>
          {[
            ['left', '⫷', 'Alinhar à esquerda'],
            ['center', '≡', 'Centralizar'],
            ['right', '⫸', 'Alinhar à direita'],
            ['wrap-left', '▧≡', 'Texto ao lado (foto à esquerda)'],
            ['wrap-right', '≡▨', 'Texto ao lado (foto à direita)']
          ].map(([v, icon, label]) => (
            <button key={v} type="button" title={tx(label)} className={fig.el.dataset.align === v ? 'on' : ''} onClick={() => figDo('align', v)}>
              {icon}
            </button>
          ))}
          <span className="nr-fig-sep" />
          <button type="button" title={tx('Diminuir')} onClick={() => figDo('grow', -10)}>
            −
          </button>
          <span className="nr-fig-size" title={tx('Arraste os cantos da foto para mudar o tamanho')}>
            {parseInt(fig.el.style.width, 10) || 70}%
          </span>
          <button type="button" title={tx('Aumentar')} onClick={() => figDo('grow', 10)}>
            ＋
          </button>
          <span className="nr-fig-sep" />
          <button type="button" title={tx('Tirar a foto')} className="danger" onClick={() => figDo('delete')}>
            🗑
          </button>
        </div>
      )}
      {fig &&
        fig.el.isConnected &&
        (() => {
          const img = fig.el.querySelector('img');
          const ir = (img || fig.el).getBoundingClientRect();
          return (
            <>
              <span className="nr-fig-handle" style={{ position: 'fixed', left: ir.right - 7, top: ir.bottom - 7 }} onPointerDown={(e) => startFigResize(e, 'right')} title={tx('Arraste para mudar o tamanho')} />
              <span className="nr-fig-handle" style={{ position: 'fixed', left: ir.left - 7, top: ir.bottom - 7 }} onPointerDown={(e) => startFigResize(e, 'left')} title={tx('Arraste para mudar o tamanho')} />
              <span className="nr-fig-outline" style={{ position: 'fixed', left: ir.left, top: ir.top, width: ir.width, height: ir.height }} />
            </>
          );
        })()}
      <div
        ref={ref}
        className="np-rt-area"
        contentEditable
        suppressContentEditableWarning
        spellCheck
        data-placeholder={tx('Escreva aqui como a nota vai nascer… use a barra acima para formatar')}
        onInput={changed}
        onBlur={() => {
          keepCaret();
          changed();
        }}
        onKeyUp={keepCaret}
        onMouseUp={keepCaret}
        onPaste={(e) => {
          const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter(isImgFile);
          if (!files.length) return;
          e.preventDefault();
          keepCaret();
          insertImages(files);
        }}
        onDragOver={(e) => {
          if ([...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault();
        }}
        onDrop={(e) => {
          const files = [...(e.dataTransfer.files || [])].filter(isImgFile);
          if (!files.length) return;
          e.preventDefault();
          const at = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
          insertImages(files, at);
        }}
        onClick={(e) => {
          // clicou numa foto: aparecem as opções dela (iguais às das notas)
          const img = e.target.closest && e.target.closest('img');
          if (img && ref.current.contains(img)) {
            let f = img.closest('figure');
            if (!f) {
              f = document.createElement('figure');
              f.className = 'nr-fig';
              f.dataset.align = 'center';
              f.style.width = '70%';
              img.replaceWith(f);
              f.appendChild(img);
            }
            setFig({ el: f });
            return;
          }
          setFig(null);
          // caixinha da tarefa: clique à esquerda marca/desmarca
          const li = e.target.closest && e.target.closest('ul.checklist > li');
          if (li && e.clientX - li.getBoundingClientRect().left < 24) {
            li.setAttribute('data-checked', li.getAttribute('data-checked') === 'true' ? 'false' : 'true');
            changed();
          }
        }}
      />
    </div>
  );
}

// Foto do presset (capa ou imagem ícone)
function PresetImage({ id, round, label, onPick, onRemove }) {
  const url = useMediaUrl(id || null);
  return (
    <div className={`np-pf-img ${round ? 'round' : ''}`}>
      <button type="button" className="np-pf-img-box" onClick={onPick} title={tx('Escolher {v1}', { v1: label.toLowerCase() })}>
        {url ? <img src={url} alt="" /> : <span>＋</span>}
      </button>
      <span className="np-pf-img-label">
        {label}
        {id && (
          <button type="button" onClick={onRemove}>
            {tx('remover')}
          </button>
        )}
      </span>
    </div>
  );
}
const NOTE_COLORS = ['#e5484d', '#f76b15', '#e2a336', '#30a46c', '#12a594', '#0090ff', '#3e63dd', '#8e4ec6', '#d6409f', '#8b8d98'];

// ---------- Janela para criar / editar um presset ----------
export function PresetEditor({ preset, folders, onSave, onDelete, onClose }) {
  const [p, setP] = useState(() => {
    const base = { ...emptyPreset(), ...preset };
    // presset antigo (texto simples): vira texto com formatação
    if (typeof base.contentHtml !== 'string') base.contentHtml = templateToHtml(base.content || '');
    return base;
  });
  const fileRef = useRef(null);
  const imgField = useRef('cover');
  const [emojiAt, setEmojiAt] = useState(null);
  const pickImg = (field) => {
    imgField.current = field;
    fileRef.current?.click();
  };
  const onImg = async (file) => {
    if (!file || !/^image\//.test(file.type)) return;
    const field = imgField.current;
    try {
      const id = await putMedia(await shrinkImage(file, field === 'avatar' ? 320 : 1100));
      setP((cur) => ({ ...cur, [field]: id }));
    } catch {
      /* sem armazenamento de imagens */
    }
  };
  const [tagsText, setTagsText] = useState(() => (preset.tags || []).join(', '));
  const set = (fields) => setP((cur) => ({ ...cur, ...fields }));
  const paths = useMemo(() => folderPaths(folders), [folders]);
  const folderName = (paths.find((x) => x.id === p.folderId) || {}).label || '';

  useEffect(() => {
    const key = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);

  const save = () => {
    onSave({
      ...p,
      name: p.name.trim() || 'Presset',
      tags: tagsText
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean)
    });
  };

  const ctx = { n: 1, folderName: folderName.split(' / ').pop() };
  const previewTitle = fillTokens(p.title, p, ctx).trim() || p.name;

  return (
    <div className="np-preset-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="np-preset-window" role="dialog" aria-label={tx('Editar presset')}>
        <div className="np-preset-head">
          <h3>{preset.id ? tx('Editar presset') : tx('Novo presset')}</h3>
          <button type="button" className="nr-window-close" onClick={onClose} aria-label={tx('Fechar')}>
            ✕
          </button>
        </div>

        <div className="np-preset-body">
          <div className="np-pf-row">
            <label className="np-pf" style={{ flex: 1 }}>
              <span>{tx('Nome do presset')}</span>
              <input className="search-input" autoFocus value={p.name} onChange={(e) => set({ name: e.target.value })} onFocus={(e) => e.target.select()} />
            </label>
            <label className="np-pf">
              <span>{tx('Pasta de destino')}</span>
              <select className="search-input" value={p.folderId || ''} onChange={(e) => set({ folderId: e.target.value || null })}>
                <option value="">{tx('Sem pasta')}</option>
                {paths.map((f) => (
                  <option key={f.id} value={f.id}>
                    📁 {f.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="np-pf">
            <span>{tx('Emoji')}</span>
            <div className="np-pf-emojis">
              {EMOJI_CHOICES.map((em) => (
                <button key={em} type="button" className={p.emoji === em ? 'on' : ''} onClick={() => set({ emoji: em })}>
                  {em}
                </button>
              ))}
              {p.emoji && !EMOJI_CHOICES.includes(p.emoji) && (
                <button type="button" className="on">
                  {p.emoji}
                </button>
              )}
              <button
                type="button"
                className="np-pf-emoji-plus"
                title={tx('Qualquer emoji')}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setEmojiAt({ x: r.left - 120, y: r.bottom + 6 });
                }}
              >
                ＋
              </button>
            </div>
          </div>
          {emojiAt && (
            <EmojiPicker
              x={emojiAt.x}
              y={emojiAt.y}
              title={tx('Emoji do presset')}
              value={p.emoji}
              hostEl={document.querySelector('.np-preset-window')}
              onPick={(em) => {
                set({ emoji: em });
                setEmojiAt(null);
              }}
              onClose={() => setEmojiAt(null)}
            />
          )}

          <div className="np-pf">
            <span>{tx('Visual da nota')}</span>
            <div className="np-pf-visual">
              <PresetImage id={p.cover} label={tx('Capa')} onPick={() => pickImg('cover')} onRemove={() => set({ cover: null })} />
              <PresetImage id={p.avatar} round label={tx('Imagem ícone')} onPick={() => pickImg('avatar')} onRemove={() => set({ avatar: null })} />
              <div className="np-pf-colors">
                <small>{tx('Cor (no mapa)')}</small>
                <div>
                  <button type="button" className={`np-pf-color none ${!p.color ? 'on' : ''}`} onClick={() => set({ color: null })} title={tx('Cor automática')}>
                    ✕
                  </button>
                  {NOTE_COLORS.map((c) => (
                    <button key={c} type="button" className={`np-pf-color ${p.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => set({ color: c })} title={c} />
                  ))}
                </div>
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                onImg(e.target.files && e.target.files[0]);
                e.target.value = '';
              }}
            />
          </div>

          <label className="np-pf">
            <span>{tx('Título da nota')}</span>
            <input className="search-input" value={p.title} onChange={(e) => set({ title: e.target.value })} placeholder={tx('Ex.: Diário {data}')} />
            <small className="np-pf-preview">
              {tx('Vai ficar:')} <b>{previewTitle}</b>
            </small>
          </label>

          <div className="np-pf-row">
            <label className="np-pf">
              <span>{tx('Data usada')}</span>
              <select className="search-input" value={String(p.dateOffset || 0)} onChange={(e) => set({ dateOffset: Number(e.target.value) })}>
                <option value="-1">{tx('Ontem')}</option>
                <option value="0">{tx('Hoje (dia de criar)')}</option>
                <option value="1">{tx('Amanhã')}</option>
                <option value="7">{tx('Daqui a 1 semana')}</option>
                <option value="30">{tx('Daqui a 30 dias')}</option>
              </select>
            </label>
            <label className="np-pf">
              <span>{tx('Hora')}</span>
              <span className="np-pf-time">
                <input className="search-input" type="time" value={p.time || ''} onChange={(e) => set({ time: e.target.value })} />
                {p.time && (
                  <button type="button" className="btn small" onClick={() => set({ time: '' })} title={tx('Usar a hora em que a nota for criada')}>
                    {tx('Agora')}
                  </button>
                )}
              </span>
              <small className="np-pf-preview">{p.time ? tx('Hora fixa') : tx('Vazio = hora em que criar')}</small>
            </label>
          </div>

          <div className="np-pf">
            <span>{tx('Texto inicial (do jeito que a nota vai nascer)')}</span>
            <RichPresetText html={p.contentHtml} onChange={(contentHtml) => set({ contentHtml })} />
          </div>
          <div className="np-pf-tokens">
            {TOKENS.map(([tk, label]) => (
              <button
                key={tk}
                type="button"
                title={tx(label)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  // entra onde está o cursor do texto
                  const area = document.querySelector('.np-preset-window .np-rt-area');
                  const sel = window.getSelection();
                  if (area && sel && sel.rangeCount && area.contains(sel.anchorNode)) document.execCommand('insertText', false, tk);
                  else if (area) {
                    area.focus();
                    const r = document.createRange();
                    r.selectNodeContents(area);
                    r.collapse(false);
                    sel.removeAllRanges();
                    sel.addRange(r);
                    document.execCommand('insertText', false, tk);
                  }
                  if (area) set({ contentHtml: sanitizeHtml(area.innerHTML) });
                }}
              >
                {tx(tk)}
              </button>
            ))}
            <small>{tx('Clique para colocar no texto, onde está o cursor. Na hora de criar a nota, vira a data, a hora…')}</small>
          </div>

          <div className="np-pf">
            <span>{tx('Páginas que já nascem com a nota (+Pag)')}</span>
            <div className="np-pf-pages">
              {(p.pages || []).map((pg, i) => (
                <div key={i} className="np-pf-page">
                  <span>📄</span>
                  <input
                    className="search-input"
                    value={pg.title}
                    placeholder={tx('Nome da página (ex.: Tarefas de {dia-semana})')}
                    onChange={(e) => set({ pages: (p.pages || []).map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })}
                  />
                  <button
                    type="button"
                    className={`np-pf-page-place ${String(p.contentHtml || '').includes(`{pagina-${i + 1}}`) ? 'is-placed' : ''}`}
                    title={tx('Põe o marcador {pagina-{v1}} onde está o cursor no texto: o link da página entra ali', { v1: i + 1 })}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertAtCursor(`{pagina-${i + 1}}`, set)}
                  >
                    {String(p.contentHtml || '').includes(`{pagina-${i + 1}}`) ? tx('📍 No texto ✓') : tx('📍 Pôr no texto')}
                  </button>
                  <button
                    type="button"
                    title={tx('Tirar esta página')}
                    onClick={() =>
                      // some a página e o marcador dela; os das seguintes andam uma casa
                      set({
                        pages: (p.pages || []).filter((_, j) => j !== i),
                        contentHtml: String(p.contentHtml || '')
                          .replace(new RegExp(`\\{pagina-${i + 1}\\}`, 'g'), '')
                          .replace(/\{pagina-(\d+)\}/g, (m, k) => (Number(k) > i + 1 ? `{pagina-${Number(k) - 1}}` : m))
                      })
                    }
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button type="button" className="np-pf-page-add" onClick={() => set({ pages: [...(p.pages || []), { title: '' }] })}>
                {tx('＋ Página com nome próprio')}
              </button>
              <small>{tx('Cada uma vira uma página dentro da nota. Com “📍 Pôr no texto” o link entra onde está o cursor no texto inicial; sem isso, vai para o fim. Dá para usar')} {tx('{data}')}, {'{n}'}{tx('… no nome.')}</small>
            </div>
          </div>

          <label className="np-pf">
            <span>{tx('Tags (separadas por vírgula)')}</span>
            <input className="search-input" value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder={tx('diario, {mes-nome}')} />
          </label>

          <div className="np-pf-checks">
            <label>
              <input type="checkbox" checked={Boolean(p.asNeuron)} onChange={(e) => set({ asNeuron: e.target.checked })} /> {tx('Já nasce como neurônio (aparece no mapa)')}
            </label>
            <label>
              <input type="checkbox" checked={p.openAfter !== false} onChange={(e) => set({ openAfter: e.target.checked })} /> {tx('Abrir a nota depois de criar')}
            </label>
          </div>
        </div>

        <div className="np-preset-foot">
          {preset.id && (
            <button type="button" className="btn small danger" onClick={() => onDelete(preset)}>
              {tx('🗑 Excluir presset')}
            </button>
          )}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn small" onClick={onClose}>
            {tx('Cancelar')}
          </button>
          <button type="button" className="btn small btn-primary" onClick={save}>
            {tx('Salvar presset')}
          </button>
        </div>
      </div>
    </div>
  );
}
