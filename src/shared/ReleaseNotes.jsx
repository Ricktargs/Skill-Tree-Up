// =========================================================
// 📜 NOTAS DE ATUALIZAÇÃO — o que mudou em cada versão
// Junta as notas escritas (notas-de-versao/*.md, embutidas no app) com o
// histórico das versões mais antigas (changelogOld.json). A mais nova abre
// sozinha; dá para buscar. Esc ou clicar fora fecha.
// =========================================================
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import './releaseNotes.css';
import OLD from './changelogOld.json';
import DATES from './changelogDates.json';
import { APP_VERSION, openChangelog } from './updater.js';
import { tx, getLocale } from '../i18n/index.jsx';

const MD = import.meta.glob('../../notas-de-versao/*.md', { query: '?raw', import: 'default', eager: true });

/* ---------- aberta ou não ---------- */
let open = false;
const subs = new Set();
export const setReleaseNotesOpen = (v) => {
  open = typeof v === 'function' ? v(open) : Boolean(v);
  subs.forEach((f) => f());
};
const useOpen = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => open);

const vkey = (v) => String(v).split('.').map((n) => String(parseInt(n, 10) || 0).padStart(4, '0')).join('.');
const brDate = (d) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString(getLocale()) : '');

// markdown simples: ## títulos, - itens, **negrito**
function blocksOf(md) {
  const out = [];
  String(md || '')
    .replace(/\r/g, '')
    .split('\n')
    .forEach((raw) => {
      const line = raw.trimEnd();
      if (!line.trim() || /^#\s/.test(line)) return; // título "# ORBE-G vX" já vai no cabeçalho
      const h = line.match(/^#{2,4}\s+(.*)$/);
      if (h) return out.push({ t: 'h', text: h[1] });
      const li = line.match(/^\s*[-*]\s+(.*)$/);
      if (li) return out.push({ t: 'li', text: li[1], sub: /^\s{2,}/.test(line) });
      out.push({ t: 'p', text: line.trim() });
      return undefined;
    });
  return out;
}
const Inline = ({ text }) =>
  String(text)
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .map((part, i) => (part.startsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : <React.Fragment key={i}>{part}</React.Fragment>));

function allVersions() {
  const list = Object.entries(MD).map(([file, text]) => {
    const version = (file.match(/v(\d+\.\d+\.\d+)\.md$/) || [])[1];
    return { version, date: DATES[version] || '', blocks: blocksOf(text), text: String(text) };
  });
  OLD.forEach((o) => {
    if (list.some((x) => x.version === o.version)) return;
    list.push({ version: o.version, date: o.date, blocks: o.items.map((text) => ({ t: 'li', text })), text: o.items.join(' ') });
  });
  return list.filter((x) => x.version).sort((a, b) => vkey(b.version).localeCompare(vkey(a.version)));
}

// texto da nota para copiar (sem as marcas de formatação)
const plain = (t) => String(t).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
const noteText = (v) =>
  [`ORBE-G v${v.version}${v.date ? ` (${brDate(v.date)})` : ''}`, ...v.blocks.map((b) => (b.t === 'h' ? `\n${plain(b.text)}` : b.t === 'li' ? `${b.sub ? '    ' : ''}• ${plain(b.text)}` : plain(b.text)))].join('\n');

function NotesWindow() {
  const [copied, setCopied] = useState(null);
  const copy = async (v) => {
    const text = noteText(v);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(v.version);
    setTimeout(() => setCopied((c) => (c === v.version ? null : c)), 1600);
  };
  const versions = useMemo(allVersions, []);
  const [q, setQ] = useState('');
  const [openSet, setOpenSet] = useState(() => new Set(versions.slice(0, 1).map((v) => v.version)));
  useEffect(() => {
    const k = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setReleaseNotesOpen(false);
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, []);
  const nq = q.trim().toLowerCase();
  const shown = nq ? versions.filter((v) => `v${v.version} ${v.text}`.toLowerCase().includes(nq)) : versions;
  const toggle = (ver) =>
    setOpenSet((s) => {
      const n = new Set(s);
      if (n.has(ver)) n.delete(ver);
      else n.add(ver);
      return n;
    });
  return (
    <div className="rn-backdrop" onPointerDown={(e) => e.target === e.currentTarget && setReleaseNotesOpen(false)}>
      <div className="rn-window" role="dialog" aria-label={tx('Notas de atualização')}>
        <header className="rn-top">
          <div>
            <h3>{tx('📜 Notas de atualização')}</h3>
            <p>
              {tx('Você está na')} <b>v{APP_VERSION}</b> · {versions.length} {tx('versões')}
            </p>
          </div>
          <button type="button" className="rn-x" onClick={() => setReleaseNotesOpen(false)} aria-label={tx('Fechar')}>
            ✕
          </button>
        </header>
        <div className="rn-tools">
          <input className="rn-search" type="search" placeholder={tx('Buscar nas novidades (ex.: Kanban, backup, figurinha)…')} value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="button" className="rn-btn" onClick={() => setOpenSet(new Set(openSet.size >= shown.length ? [] : shown.map((v) => v.version)))}>
            {openSet.size >= shown.length ? tx('Fechar todas') : tx('Abrir todas')}
          </button>
        </div>
        <div className="rn-list">
          {shown.length === 0 && <p className="rn-empty">{tx('Nada encontrado.')}</p>}
          {shown.map((v) => {
            const isOpen = nq || openSet.has(v.version);
            const current = v.version === APP_VERSION;
            return (
              <section key={v.version} className={`rn-ver ${isOpen ? 'open' : ''} ${current ? 'current' : ''}`}>
                <button type="button" className="rn-ver-head" onClick={() => toggle(v.version)} aria-expanded={Boolean(isOpen)}>
                  <span className="rn-caret">{isOpen ? '▾' : '▸'}</span>
                  <b>v{v.version}</b>
                  {current && <em className="rn-tag">{tx('sua versão')}</em>}
                  <small>{brDate(v.date)}</small>
                </button>
                <button type="button" className={`rn-copy ${copied === v.version ? 'ok' : ''}`} onClick={() => copy(v)} title={tx('Copiar as informações desta nota')}>
                  {copied === v.version ? tx('✓ Copiado') : tx('Copiar')}
                </button>
                {isOpen && (
                  <div className="rn-body">
                    {v.blocks.map((b, i) =>
                      b.t === 'h' ? (
                        <h4 key={i}>
                          <Inline text={b.text} />
                        </h4>
                      ) : b.t === 'li' ? (
                        <p key={i} className={`rn-li ${b.sub ? 'sub' : ''}`}>
                          <Inline text={b.text} />
                        </p>
                      ) : (
                        <p key={i} className="rn-p">
                          <Inline text={b.text} />
                        </p>
                      )
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
        <footer className="rn-foot">
          <button type="button" className="rn-link" onClick={() => openChangelog()}>
            {tx('Ver também na página de versões (GitHub)')}
          </button>
        </footer>
      </div>
    </div>
  );
}

export default function ReleaseNotes() {
  return useOpen() ? <NotesWindow /> : null;
}
