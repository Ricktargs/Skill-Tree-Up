import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './notesTransfer.css';
import { collectScope, countFolders, countNotes, safeName } from './io/model.js';
import { FORMATS, exportNotes } from './io/exporters.js';
import { IMPORT_ACCEPT, createImported, readImportFile } from './io/importers.js';
import { folderPaths } from './Presets.jsx';
import { saveBlobFile } from '../../shared/saveFile.js';
import { sfx } from '../arvore/lib/sound.js';
import { tx } from '../../i18n/index.jsx';

// =========================================================
// IMPORTAR / EXPORTAR NOTAS (janela do ✏️)
// Exportar: esta nota, uma pasta (com subpastas) ou tudo, em PDF, DOCX,
// EPUB, HTML ou TXT — num arquivo só (pastas viram capítulos) ou um
// arquivo por nota dentro de um ZIP com as mesmas pastas.
// Importar: TXT, MD, HTML, DOCX, EPUB e ZIP (recria as pastas).
// As escolhas ficam salvas para a próxima vez.
// =========================================================

const SETTINGS_KEY = 'nr-io-settings-v1';
const DEFAULTS = {
  format: 'pdf',
  mode: 'single',
  author: '',
  toc: true,
  pages: true,
  images: true,
  meta: false,
  emoji: true,
  pageBreak: true,
  pdf: { size: 'a4', orient: 'portrait', margin: 'normal', font: 'helvetica', fontSize: 11, cover: true, pageNumbers: true },
  docx: { size: 'a4', orient: 'portrait', margin: 'normal', font: 'Calibri', fontSize: 11, cover: false, pageNumbers: true },
  epub: { cover: 'auto', theme: 'light', font: 'serif' },
  html: { theme: 'light', font: 'serif', width: 'normal' },
  txt: { wrap: 0, lineEnd: 'crlf', bom: true },
  imp: { split: false, folderPerFile: false, asNeuron: false }
};
const loadSettings = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    const out = { ...DEFAULTS, ...v };
    ['pdf', 'docx', 'epub', 'html', 'txt', 'imp'].forEach((k) => (out[k] = { ...DEFAULTS[k], ...(v[k] || {}) }));
    return out;
  } catch {
    return DEFAULTS;
  }
};

const FORMAT_CARDS = [
  ['pdf', '📕', 'PDF', 'Para ler, imprimir e enviar'],
  ['docx', '📘', 'Word', 'Para editar no Word ou Docs'],
  ['epub', '📗', 'EPUB', 'Livro para Kindle e celular'],
  ['html', '🌐', 'HTML', 'Página que abre no navegador'],
  ['txt', '📄', 'TXT', 'Só o texto, leve']
];

function Seg({ value, options, onChange }) {
  return (
    <div className="nt-seg" role="radiogroup">
      {options.map(([v, label]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}
function Check({ checked, onChange, children, hint }) {
  return (
    <label className="nt-check" title={hint}>
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}
function Field({ label, children }) {
  return (
    <label className="nt-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export default function NotesTransfer({ store, noteId, pageId = null, folderId, startTab = 'export', onClose, onOpenNote }) {
  const [tab, setTab] = useState(startTab);
  const [s, setS] = useState(loadSettings);
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch {
      /* só não lembra */
    }
  }, [s]);
  const set = (patch) => setS((cur) => ({ ...cur, ...patch }));
  const setF = (fmt, patch) => setS((cur) => ({ ...cur, [fmt]: { ...cur[fmt], ...patch } }));

  // Esc fecha
  useEffect(() => {
    const on = (e) => {
      if (e.key !== 'Escape' || document.querySelector('.ui-dialog-backdrop')) return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [onClose]);

  const paths = useMemo(() => folderPaths(store.folders), [store.folders]);

  // ---------- Exportar ----------
  const openPage = noteId && pageId ? (store.byId.get(noteId)?.pages || {})[pageId] : null;
  const [scopeKind, setScopeKind] = useState(openPage ? 'page' : noteId ? 'note' : folderId ? 'folder' : 'all');
  const [scopeFolder, setScopeFolder] = useState(folderId || (paths[0] && paths[0].id) || '');
  const [withSub, setWithSub] = useState(true);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { kind: 'ok'|'err', text }
  const scope = scopeKind === 'page' ? { kind: 'page', id: noteId, pageId } : scopeKind === 'note' ? { kind: 'note', id: noteId } : scopeKind === 'folder' ? { kind: 'folder', id: scopeFolder, sub: withSub } : { kind: 'all' };
  const tree = useMemo(() => collectScope(store, scope), [store, scope.kind, scope.id, scope.sub, scope.pageId]); // eslint-disable-line react-hooks/exhaustive-deps
  const nNotes = countNotes(tree.nodes);
  const nFolders = countFolders(tree.nodes);
  const multi = scopeKind !== 'note' && scopeKind !== 'page';
  const fmt = FORMATS[s.format];
  const docTitle = title.trim() || tree.title;
  const outName = s.mode === 'zip' && multi ? `${safeName(docTitle)} (${fmt.ext.toUpperCase()}).zip` : `${safeName(docTitle)}.${fmt.ext}`;

  const doExport = async () => {
    if (!nNotes) return;
    setBusy(true);
    setMsg(null);
    try {
      const { blob, fileName } = await exportNotes(store, scope, { ...s, title: docTitle, mode: multi ? s.mode : 'single' });
      const ok = await saveBlobFile(fileName, blob, { title: tx('Exportar notas'), question: tx('Onde salvar as notas?') });
      if (ok) {
        sfx.play('grow');
        setMsg({ kind: 'ok', text: tx('Pronto: {fileName} ({v2} KB)', { fileName, v2: Math.max(1, Math.round(blob.size / 1024)) }) });
      }
    } catch (err) {
      console.error(err);
      sfx.play('error');
      setMsg({ kind: 'err', text: tx('Não deu para exportar: {v1}', { v1: (err && err.message) || err }) });
    } finally {
      setBusy(false);
    }
  };

  // ---------- Importar ----------
  const fileRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [preview, setPreview] = useState(null); // { notes, errors }
  const [dest, setDest] = useState(folderId || '');
  const [drag, setDrag] = useState(false);
  const readFiles = async (list, imp = s.imp) => {
    const arr = [...(list || [])];
    setFiles(arr);
    if (!arr.length) return setPreview(null);
    setBusy(true);
    setMsg(null);
    const notes = [];
    const errors = [];
    for (const f of arr) {
      try {
        const got = await readImportFile(f, { split: imp.split });
        const prefix = imp.folderPerFile && !/\.(epub)$/i.test(f.name) ? [safeName(f.name.replace(/\.[^.]+$/, ''), 'importado')] : [];
        got.forEach((n) => notes.push({ ...n, folderPath: [...prefix, ...(n.folderPath || [])], from: f.name }));
      } catch (err) {
        errors.push(`${f.name}: ${(err && err.message) || err}`);
      }
    }
    setPreview({ notes, errors });
    setBusy(false);
  };
  const setImp = (patch) => {
    const next = { ...s.imp, ...patch };
    setF('imp', patch);
    if (files.length) readFiles(files, next);
  };
  const doImport = () => {
    if (!preview || !preview.notes.length) return;
    const created = createImported(store, preview.notes, { baseFolderId: dest || null, asNeuron: s.imp.asNeuron });
    sfx.play('grow');
    setMsg({ kind: 'ok', text: tx('{length} nota(s) importada(s).', { length: created.length }) });
    setFiles([]);
    setPreview(null);
    if (created[0] && onOpenNote) onOpenNote(created[0].id);
  };

  const sizeOpts = [
    ['a4', 'A4'],
    ['letter', 'Carta'],
    ['a5', 'A5'],
    ['legal', 'Ofício']
  ];
  const marginOpts = [
    ['narrow', 'Estreitas'],
    ['normal', 'Normais'],
    ['wide', 'Largas']
  ];
  const orientOpts = [
    ['portrait', 'Em pé'],
    ['landscape', 'Deitada']
  ];

  return createPortal(
    <div className="nt-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="nt-window" role="dialog" aria-label={tx('Importar e exportar notas')}>
        <header className="nt-head">
          <div className="nt-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'export'} className={tab === 'export' ? 'on' : ''} onClick={() => setTab('export')}>
              {tx('⤓ Exportar')}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'import'} className={tab === 'import' ? 'on' : ''} onClick={() => setTab('import')}>
              {tx('⤒ Importar')}
            </button>
          </div>
          <button type="button" className="nr-window-close" onClick={onClose} aria-label={tx('Fechar')} title={tx('Fechar (Esc)')}>
            ✕
          </button>
        </header>

        {tab === 'export' ? (
          <div className="nt-body">
            <section>
              <h4>{tx('O que exportar')}</h4>
              <Seg
                value={scopeKind}
                onChange={setScopeKind}
                options={[...(openPage ? [['page', tx('📄 Só esta página ({v1})', { v1: openPage.title || tx('Página') })]] : []), ...(noteId ? [['note', '📝 Esta nota']] : []), ...(paths.length ? [['folder', '📁 Uma pasta']] : []), ['all', '🗂 Todas as notas']]}
              />
              {scopeKind === 'folder' && (
                <div className="nt-row">
                  <select className="nt-select" value={scopeFolder} onChange={(e) => setScopeFolder(e.target.value)}>
                    {paths.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <Check checked={withSub} onChange={setWithSub}>
                    {tx('com as subpastas')}
                  </Check>
                </div>
              )}
              <p className="nt-count">
                {nNotes} {tx('nota(s)')}{nFolders ? tx(' em {nFolders} pasta(s)', { nFolders }) : ''}
                {!nNotes && tx(' — nada para exportar aqui')}
              </p>
            </section>

            <section>
              <h4>{tx('Formato')}</h4>
              <div className="nt-formats">
                {FORMAT_CARDS.map(([id, ico, label, desc]) => (
                  <button key={id} type="button" className={`nt-format ${s.format === id ? 'on' : ''}`} onClick={() => set({ format: id })}>
                    <span className="nt-format-ico">{tx(ico)}</span>
                    <b>{tx(label)}</b>
                    <small>{tx(desc)}</small>
                  </button>
                ))}
              </div>
            </section>

            {multi && (
              <section>
                <h4>{tx('Organização')}</h4>
                <Seg
                  value={s.mode}
                  onChange={(v) => set({ mode: v })}
                  options={[
                    ['single', '📚 Um arquivo só (pastas viram capítulos)'],
                    ['zip', '🗜 Um arquivo por nota (ZIP com as pastas)']
                  ]}
                />
              </section>
            )}

            <section className="nt-grid">
              <Field label={tx('Título')}>
                <input className="nt-input" value={title} placeholder={tree.title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label={tx('Autor')}>
                <input className="nt-input" value={s.author} placeholder={tx('(opcional)')} onChange={(e) => set({ author: e.target.value })} />
              </Field>
            </section>

            <section>
              <h4>{tx('Conteúdo')}</h4>
              <div className="nt-checks">
                {multi && s.mode === 'single' && (
                  <Check checked={s.toc} onChange={(v) => set({ toc: v })}>
                    {tx('Sumário')}
                  </Check>
                )}
                <Check checked={s.pages} onChange={(v) => set({ pages: v })} hint={tx('Páginas criadas com +Pag dentro das notas')}>
                  {tx('Páginas (+Pag)')}
                </Check>
                {s.format !== 'txt' && (
                  <Check checked={s.images} onChange={(v) => set({ images: v })}>
                    {tx('Imagens')}
                  </Check>
                )}
                <Check checked={s.meta} onChange={(v) => set({ meta: v })}>
                  {tx('Tags e datas')}
                </Check>
                <Check checked={s.emoji} onChange={(v) => set({ emoji: v })} hint={s.format === 'pdf' ? tx('No PDF os emojis não aparecem (a fonte do PDF não tem)') : undefined}>
                  {tx('Emoji no título')}
                </Check>
                {(s.format === 'pdf' || s.format === 'docx') && multi && s.mode === 'single' && (
                  <Check checked={s.pageBreak} onChange={(v) => set({ pageBreak: v })}>
                    {tx('Cada nota numa página nova')}
                  </Check>
                )}
              </div>
            </section>

            {(s.format === 'pdf' || s.format === 'docx') && (
              <section className="nt-grid">
                <Field label={tx('Papel')}>
                  <Seg value={s[s.format].size} onChange={(v) => setF(s.format, { size: v })} options={sizeOpts} />
                </Field>
                <Field label={tx('Orientação')}>
                  <Seg value={s[s.format].orient} onChange={(v) => setF(s.format, { orient: v })} options={orientOpts} />
                </Field>
                <Field label={tx('Margens')}>
                  <Seg value={s[s.format].margin} onChange={(v) => setF(s.format, { margin: v })} options={marginOpts} />
                </Field>
                <Field label={tx('Fonte')}>
                  <select className="nt-select" value={s[s.format].font} onChange={(e) => setF(s.format, { font: e.target.value })}>
                    {s.format === 'pdf'
                      ? [
                          ['helvetica', 'Helvetica (sem serifa)'],
                          ['times', 'Times (com serifa)']
                        ].map(([v, l]) => (
                          <option key={v} value={v}>
                            {tx(l)}
                          </option>
                        ))
                      : ['Calibri', 'Arial', 'Georgia', 'Times New Roman', 'Cambria', 'Verdana'].map((v) => (
                          <option key={v} value={v}>
                            {tx(v)}
                          </option>
                        ))}
                  </select>
                </Field>
                <Field label={tx('Tamanho da letra: {fontSize} pt', { fontSize: s[s.format].fontSize })}>
                  <input type="range" min="9" max="14" value={s[s.format].fontSize} onChange={(e) => setF(s.format, { fontSize: +e.target.value })} />
                </Field>
                <div className="nt-checks">
                  {multi && s.mode === 'single' && (
                    <Check checked={s[s.format].cover} onChange={(v) => setF(s.format, { cover: v })}>
                      {tx('Capa')}
                    </Check>
                  )}
                  <Check checked={s[s.format].pageNumbers} onChange={(v) => setF(s.format, { pageNumbers: v })}>
                    {tx('Número das páginas')}
                  </Check>
                </div>
              </section>
            )}
            {s.format === 'epub' && (
              <section className="nt-grid">
                <Field label={tx('Capa')}>
                  <Seg
                    value={s.epub.cover}
                    onChange={(v) => setF('epub', { cover: v })}
                    options={[
                      ['auto', 'Com capa'],
                      ['none', 'Sem capa']
                    ]}
                  />
                </Field>
                {s.epub.cover !== 'none' && (
                  <Field label={tx('Cor da capa')}>
                    <Seg
                      value={s.epub.theme}
                      onChange={(v) => setF('epub', { theme: v })}
                      options={[
                        ['light', 'Azul'],
                        ['dark', 'Noite'],
                        ['sepia', 'Sépia']
                      ]}
                    />
                  </Field>
                )}
                <Field label={tx('Letra')}>
                  <Seg
                    value={s.epub.font}
                    onChange={(v) => setF('epub', { font: v })}
                    options={[
                      ['serif', 'Com serifa'],
                      ['sans', 'Sem serifa']
                    ]}
                  />
                </Field>
              </section>
            )}
            {s.format === 'html' && (
              <section className="nt-grid">
                <Field label={tx('Tema')}>
                  <Seg
                    value={s.html.theme}
                    onChange={(v) => setF('html', { theme: v })}
                    options={[
                      ['light', 'Claro'],
                      ['dark', 'Escuro'],
                      ['sepia', 'Sépia']
                    ]}
                  />
                </Field>
                <Field label={tx('Letra')}>
                  <Seg
                    value={s.html.font}
                    onChange={(v) => setF('html', { font: v })}
                    options={[
                      ['serif', 'Com serifa'],
                      ['sans', 'Sem serifa']
                    ]}
                  />
                </Field>
                <Field label={tx('Largura do texto')}>
                  <Seg
                    value={s.html.width}
                    onChange={(v) => setF('html', { width: v })}
                    options={[
                      ['narrow', 'Estreita'],
                      ['normal', 'Normal'],
                      ['wide', 'Larga']
                    ]}
                  />
                </Field>
              </section>
            )}
            {s.format === 'txt' && (
              <section className="nt-grid">
                <Field label={tx('Quebrar linhas')}>
                  <Seg
                    value={+s.txt.wrap}
                    onChange={(v) => setF('txt', { wrap: v })}
                    options={[
                      [0, 'Não'],
                      [72, '72'],
                      [80, '80'],
                      [100, '100 letras']
                    ]}
                  />
                </Field>
                <Field label={tx('Fim de linha')}>
                  <Seg
                    value={s.txt.lineEnd}
                    onChange={(v) => setF('txt', { lineEnd: v })}
                    options={[
                      ['crlf', 'Windows'],
                      ['lf', 'Mac / Linux / celular']
                    ]}
                  />
                </Field>
                <div className="nt-checks">
                  <Check checked={s.txt.bom} onChange={(v) => setF('txt', { bom: v })} hint={tx('Garante que os acentos aparecem certos em programas antigos')}>
                    {tx('Acentos certos em qualquer programa (UTF-8 com BOM)')}
                  </Check>
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="nt-body">
            <section>
              <div
                className={`nt-drop ${drag ? 'on' : ''}`}
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDrag(false);
                  readFiles(e.dataTransfer.files);
                }}
                role="button"
                tabIndex={0}
              >
                <div className="nt-drop-ico">⤒</div>
                <b>{tx('Arraste arquivos aqui ou clique para escolher')}</b>
                <small>{tx('TXT · Markdown · HTML · Word (DOCX) · EPUB · ZIP com pastas')}</small>
                {files.length > 0 && <small className="nt-files">{files.map((f) => f.name).join(' · ')}</small>}
              </div>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={IMPORT_ACCEPT}
                hidden
                onChange={(e) => {
                  readFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </section>

            <section className="nt-grid">
              <Field label={tx('Colocar em')}>
                <select className="nt-select" value={dest} onChange={(e) => setDest(e.target.value)}>
                  <option value="">{tx('Sem pasta (raiz)')}</option>
                  {paths.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="nt-checks">
                <Check checked={s.imp.split} onChange={(v) => setImp({ split: v })} hint={tx('Word, HTML e Markdown: cada Título 1 começa uma nota nova')}>
                  {tx('Dividir em várias notas pelos Títulos 1')}
                </Check>
                <Check checked={s.imp.folderPerFile} onChange={(v) => setImp({ folderPerFile: v })}>
                  {tx('Uma pasta com o nome de cada arquivo')}
                </Check>
                <Check checked={s.imp.asNeuron} onChange={(v) => setImp({ asNeuron: v })}>
                  {tx('Já como neurônio (aparece no mapa)')}
                </Check>
              </div>
            </section>

            {preview && (
              <section>
                <h4>{tx('Vai criar')} {preview.notes.length} {tx('nota(s)')}</h4>
                <ul className="nt-preview">
                  {preview.notes.slice(0, 200).map((n, i) => (
                    <li key={i}>
                      {(n.folderPath || []).length > 0 && <span className="nt-path">📁 {n.folderPath.join(' / ')} /</span>} {n.emoji || '📝'} {n.title}
                    </li>
                  ))}
                  {preview.notes.length > 200 && <li>{tx('… e mais')} {preview.notes.length - 200}</li>}
                </ul>
                {preview.errors.length > 0 && (
                  <div className="nt-msg err">
                    {preview.errors.map((e) => (
                      <div key={e}>⚠ {e}</div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        <footer className="nt-foot">
          {msg && <div className={`nt-msg ${msg.kind}`}>{msg.text}</div>}
          {tab === 'export' ? (
            <>
              <span className="nt-out" title={outName}>
                {outName}
              </span>
              <button type="button" className="nt-go" onClick={doExport} disabled={busy || !nNotes}>
                {busy ? tx('Gerando…') : tx('⤓ Exportar {v1}', { v1: tx(fmt.label.split(' ')[0]) })}
              </button>
            </>
          ) : (
            <>
              <span className="nt-out">{busy ? tx('Lendo os arquivos…') : files.length ? tx('{length} arquivo(s)', { length: files.length }) : ''}</span>
              <button type="button" className="nt-go" onClick={doImport} disabled={busy || !preview || !preview.notes.length}>
                {tx('⤒ Importar')} {preview && preview.notes.length ? tx('{length} nota(s)', { length: preview.notes.length }) : ''}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>,
    document.body
  );
}
