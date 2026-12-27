// =========================================================
// DROPS IDIOMAS: a pasta aberta (jogar, escolher o que entra, editar)
// e as janelinhas de editar palavra e pasta. Tudo grava em pastas.js.
// O teclado passa pelo porteiro dos jogos: ui.current = { esc, enter }.
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import RtIcon from '../../../rotinas/RtIcon.jsx';
import Emo, { IconPickButton } from '../../../shared/Emo.jsx';
import { ask } from '../../../shared/Dialog.jsx';
import { LANGS } from './banco.js';
import { MAX_ART, artOf, dropFolder, dropWord, saveFolder, saveWord, setOff } from './pastas.js';
import { bare } from './rodada.js';
import { tx } from '../../../i18n/index.jsx';

/** até 3 emojis/imagens lado a lado, no tamanho do texto em volta */
export const Art = ({ v }) => {
  const l = artOf(v);
  return (
    <span className="dr-art" data-n={l.length} aria-hidden="true">
      {l.map((x, i) => (
        <i key={i}>
          <Emo value={x} />
        </i>
      ))}
    </span>
  );
};

const GIF_MAX = 2 * 1024 * 1024;
const readUrl = (file) =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(new Error(tx('Não deu para abrir esse arquivo.')));
    r.readAsDataURL(file);
  });
/** GIF fica como é (até 2 MB); o resto diminui para 320 px, sem cortar */
async function fileToArt(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error(tx('Escolha uma imagem ou um GIF.'));
  if (file.type === 'image/gif') {
    if (file.size > GIF_MAX) throw new Error(tx('Esse GIF passa de 2 MB. Escolha um menor.'));
    return readUrl(file);
  }
  const src = await readUrl(file);
  const img = await new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => no(new Error(tx('Não deu para abrir essa imagem.')));
    i.src = src;
  });
  const w = img.naturalWidth || 320;
  const h = img.naturalHeight || 320;
  const k = Math.min(1, 320 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const webp = c.toDataURL('image/webp', 0.86);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
}

/** O desenho: combina até 3 emojis, imagens ou GIFs (enviar, colar ou arrastar) */
function ArtEdit({ value, onChange, max = MAX_ART }) {
  const list = artOf(value);
  const file = useRef(null);
  const [err, setErr] = useState('');
  const latest = useRef(null);
  latest.current = { list, onChange };
  const add = (x) => latest.current.onChange([...latest.current.list, x].slice(-max).join(' '));
  const send = async (f) => {
    setErr('');
    try {
      add(await fileToArt(f));
    } catch (e) {
      setErr(e.message);
    }
  };
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    const paste = (e) => {
      const f = [...((e.clipboardData || {}).files || [])].find((x) => /^image\//.test(x.type));
      if (!f) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      sendRef.current(f);
    };
    window.addEventListener('paste', paste, true);
    return () => window.removeEventListener('paste', paste, true);
  }, []);
  const change = (i, x) => onChange(list.map((y, j) => (j === i ? x : y)).join(' '));
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const f = e.dataTransfer.files[0];
        if (!f) return;
        e.preventDefault();
        e.stopPropagation();
        send(f);
      }}
    >
      <div className="dr-artbox">
        {list.map((x, i) => (
          <span key={`${i}${x.slice(0, 40)}`} className="slot">
            <IconPickButton value={x} title={tx('Trocar')} onChange={(v) => change(i, v)} />
            <button type="button" className="rm" onClick={() => onChange(list.filter((_, j) => j !== i).join(' '))} aria-label={tx('Tirar')} title={tx('Tirar')}>
              <RtIcon name="x" size={12} />
            </button>
          </span>
        ))}
        {(list.length < max || max === 1) && (
          <>
            {list.length < max && (
              <IconPickButton className="add" title={tx('Escolher emoji')} onChange={add}>
                <RtIcon name="plus" size={14} /> {list.length ? tx('Combinar emoji') : tx('Emoji')}
              </IconPickButton>
            )}
            <button type="button" className="add" onClick={() => file.current.click()}>
              <RtIcon name="image" size={14} /> {tx('Imagem ou GIF')}
            </button>
          </>
        )}
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            if (e.target.files[0]) send(e.target.files[0]);
            e.target.value = '';
          }}
        />
      </div>
      {err && <small className="err">{err}</small>}
    </div>
  );
}

function Modal({ ui, title, onClose, onEnter, children }) {
  useEffect(() => {
    ui.current = { esc: onClose, enter: onEnter };
  });
  useEffect(
    () => () => {
      ui.current = {};
    },
    [ui]
  );
  return (
    <div className="pw-modal" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pw-modal-box dr-form" role="dialog" aria-label={title}>
        <header>
          {title}
          <button type="button" className="dr-round-btn" onClick={onClose} aria-label={tx('Fechar')} title={tx('Fechar (Esc)')}>
            <RtIcon name="x" size={15} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

/** value: pasta (com id = editar) · onSave(banco, id) · onDelete só nas suas */
export function FolderForm({ ui, value, custom, onSave, onClose, onDelete }) {
  const [f, setF] = useState(value);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const save = () => f.name.trim() && onSave(...saveFolder(custom, f));
  const changed = f.base && (f.name !== f.base.name || f.icon !== f.base.icon || f.color !== f.base.color);
  return (
    <Modal ui={ui} title={f.id ? tx('Editar pasta') : tx('Nova pasta')} onClose={onClose} onEnter={save}>
      <label>
        {tx('Nome')}
        <input autoFocus value={f.name} maxLength={32} onChange={(e) => set({ name: e.target.value })} placeholder={tx('Ex.: Academia, Músicas, Reuniões')} />
      </label>
      <ArtEdit value={f.icon} onChange={(icon) => set({ icon })} max={1} />
      <label>
        {tx('Cor')}
        <input type="color" value={f.color} onChange={(e) => set({ color: e.target.value })} />
      </label>
      <div className="dr-form-foot">
        {onDelete && (
          <button type="button" className="vg-btn left" onClick={onDelete}>
            <RtIcon name="trash" size={14} /> {tx('Excluir')}
          </button>
        )}
        {changed && (
          <button type="button" className="vg-btn left" onClick={() => set(f.base)}>
            {tx('Original')}
          </button>
        )}
        <button type="button" className="vg-btn primary" disabled={!f.name.trim()} onClick={save}>
          {f.id ? tx('Salvar') : tx('Criar pasta')}
        </button>
      </div>
    </Modal>
  );
}

function WordForm({ ui, value, lang, folders, onSave, onClose, onDelete }) {
  const [w, setW] = useState(value);
  const first = useRef(null);
  const set = (p) => setW((x) => ({ ...x, ...p }));
  const ok = w.pt.trim() && (w.en.trim() || w.es.trim());
  const other = lang === 'en' ? 'es' : 'en';
  const save = (more) => {
    if (!ok) return;
    onSave(w, more);
    if (more) {
      setW({ ...value, kind: w.kind, theme: w.theme });
      first.current.focus();
    }
  };
  const changed = w.base && ['emoji', 'pt', 'en', 'es', 'theme'].some((k) => w[k] !== w.base[k]);
  const field = (l, main) => (
    <label key={l}>
      {tx(LANGS[l].name)}
      <input ref={main ? first : null} autoFocus={main && !w.id} value={w[l]} maxLength={120} lang={l} spellCheck={false} onChange={(e) => set({ [l]: e.target.value })} placeholder={main ? '' : tx('Opcional')} />
    </label>
  );
  return (
    <Modal ui={ui} title={w.id ? tx('Editar') : tx('Nova palavra ou frase')} onClose={onClose} onEnter={() => save(!w.id)}>
      {!w.base && (
        <div className="pw-seg small" role="group" aria-label={tx('Tipo')}>
          {[['w', 'Palavra'], ['p', 'Frase']].map(([k, n]) => (
            <button key={k} type="button" className={w.kind === k ? 'on' : ''} onClick={() => set({ kind: k })}>
              {tx(n)}
            </button>
          ))}
        </div>
      )}
      {field(lang, true)}
      <label>
        {tx('Português')}
        <input value={w.pt} maxLength={120} onChange={(e) => set({ pt: e.target.value })} />
      </label>
      {field(other, false)}
      <small className="hint">{tx('Use / para separar outras respostas que também valem. Ex.: couch / sofa')}</small>
      <ArtEdit value={w.emoji} onChange={(emoji) => set({ emoji })} />
      <small className="hint">{tx('Combine até')} {MAX_ART} {tx('emojis, imagens ou GIFs. Também dá para colar (Ctrl+V) ou arrastar.')}</small>
      <label>
        {tx('Pasta')}
        <select value={w.theme} onChange={(e) => set({ theme: e.target.value })}>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>
              {tx(f.name)}
            </option>
          ))}
        </select>
      </label>
      <div className="dr-form-foot">
        {onDelete && (
          <button type="button" className="vg-btn left" onClick={onDelete}>
            <RtIcon name="trash" size={14} /> {tx('Excluir')}
          </button>
        )}
        {changed && (
          <button type="button" className="vg-btn left" onClick={() => set(w.base)}>
            {tx('Original')}
          </button>
        )}
        {!w.id && (
          <button type="button" className="vg-btn" disabled={!ok} onClick={() => save(true)} title="Enter">
            {tx('Salvar e criar outra')}
          </button>
        )}
        <button type="button" className="vg-btn primary" disabled={!ok} onClick={() => save(false)}>
          {tx('Salvar')}
        </button>
      </div>
    </Modal>
  );
}

export function Folder({ folder, folders, bank, lang, custom, saveCustom, ui, start, onBack }) {
  const [q, setQ] = useState('');
  const [word, setWord] = useState(null);
  const [form, setForm] = useState(false);
  const s = bare(q);
  const rows = folder.rows.filter((r) => !s || bare(`${r.pt} ${r.en} ${r.es}`).includes(s));
  const inGame = (bank.themes.find((t) => t.id === folder.id) || { words: [], phrases: [] });
  const n = inGame.words.length + inGame.phrases.length;
  const allOn = rows.length > 0 && rows.every((r) => !r.off);
  const other = lang === 'en' ? 'es' : 'en';
  const blank = { theme: folder.id, kind: 'w', emoji: '', pt: '', en: '', es: '' };
  const removeFolder = async () => {
    const mine = custom.words.filter((w) => w.theme === folder.id).length;
    if (!(await ask({ title: tx('Excluir pasta'), message: tx('Excluir “{name}”{v2}? Dá para desfazer com Ctrl+Z.', { name: tx(folder.name), v2: mine ? tx(' e {v1} nela', { v1: mine === 1 ? tx('a palavra criada') : tx('as {mine} palavras criadas', { mine }) }) : '' }), yes: tx('Excluir'), no: tx('Cancelar'), danger: true }))) return;
    onBack();
    saveCustom(dropFolder(custom, folder.id));
  };
  return (
    <>
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onBack}>
          <RtIcon name="left" size={14} /> {tx('Voltar')}
        </button>
        <input className="dr-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx('Procurar')} aria-label={tx('Procurar nesta pasta')} />
      </div>
      <div className="dr-folder" style={{ '--dc': folder.color }}>
        <div className="dr-folder-head">
          <Art v={folder.icon} />
          <div>
            <b>{tx(folder.name)}</b>
            <small>
              {folder.off ? tx('fora do jogo') : tx('{n} de {length} no jogo em {v3}', { n, length: folder.rows.length, v3: tx(LANGS[lang].name).toLowerCase() })}
            </small>
          </div>
          <button type="button" className="pw-chip" onClick={() => setForm(true)}>
            <RtIcon name="folder" size={13} /> {tx('Editar pasta')}
          </button>
          <button type="button" className="dr-go" disabled={!n} onClick={() => start({ theme: folder.id })}>
            <RtIcon name="play" size={15} /> {tx('Jogar')}
          </button>
        </div>
        <div className="dr-tools">
          <button type="button" className="pw-chip" onClick={() => setWord(blank)}>
            <RtIcon name="plus" size={13} /> {tx('Nova palavra ou frase')}
          </button>
          <button type="button" className="pw-chip" disabled={!rows.length} onClick={() => saveCustom(setOff(custom, rows, allOn))}>
            <RtIcon name="check" size={13} /> {allOn ? tx('Desmarcar todas') : tx('Marcar todas')}
          </button>
          <button type="button" className="pw-chip" onClick={() => saveCustom(saveFolder(custom, { ...folder, off: !folder.off })[0])}>
            <RtIcon name={folder.off ? 'play' : 'pause'} size={13} /> {folder.off ? tx('Pôr a pasta no jogo') : tx('Tirar a pasta do jogo')}
          </button>
        </div>
        {!folder.rows.length && <p className="pw-sub">{tx('Pasta vazia. Crie a primeira palavra.')}</p>}
        {rows.map((r) => (
          <div key={r.id} className={`dr-line-row ${r.off ? 'off' : ''}`}>
            <button type="button" className={`dr-check ${r.off ? '' : 'on'}`} role="checkbox" aria-checked={!r.off} aria-label={tx('{pt}: entra no jogo', { pt: r.pt })} title={r.off ? tx('Fora do jogo') : tx('Entra no jogo')} onClick={() => saveCustom(setOff(custom, [r], !r.off))}>
              <i>{!r.off && <RtIcon name="check" size={13} />}</i>
            </button>
            <button type="button" className="dr-line-main" onClick={() => setWord(r)} title={tx('Editar')}>
              <span className="dr-word-ico">
                <Art v={r.emoji || folder.icon} />
              </span>
              <span>
                <b>{(r[lang] || r[other]).split('/').join(' / ')}</b>
                <small>{r.pt}</small>
              </span>
              {!r[lang] && <span className="dr-tag">{tx('só')} {tx(LANGS[other].name).toLowerCase()}</span>}
              {!r.base && <span className="dr-tag">{tx('sua')}</span>}
            </button>
          </div>
        ))}
      </div>
      {form && (
        <FolderForm
          ui={ui}
          value={folder}
          custom={custom}
          onClose={() => setForm(false)}
          onSave={(next) => {
            saveCustom(next);
            setForm(false);
          }}
          onDelete={folder.base ? null : removeFolder}
        />
      )}
      {word && (
        <WordForm
          key={word.id || 'nova'}
          ui={ui}
          value={word}
          lang={lang}
          folders={folders}
          onClose={() => setWord(null)}
          onSave={(w, more) => {
            saveCustom(saveWord(custom, w));
            if (!more) setWord(null);
          }}
          onDelete={
            word.id && !word.base
              ? () => {
                  saveCustom(dropWord(custom, word.id));
                  setWord(null);
                }
              : null
          }
        />
      )}
    </>
  );
}
