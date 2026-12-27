// =========================================================
// 🪞 JANELA DO ESPELHO
// Pergunta do dia (pelo contexto) → resposta → neurônio #reflexão
// ligado à habilidade. Embaixo, as reflexões anteriores.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import './espelho.css';
import { REFLEXAO_TAG, espelhoStreak, organizeReflections, questionsForToday, readEspelho, reflexaoFolder, setEspelhoOpen, skillsMentioned, useEspelhoOpen, writeEspelho } from './espelho.js';
import { useNeuronios, escapeHtml, plainText } from '../modes/neuronios/store.js';
import { dayKey, readProfile } from '../shared/activity.js';
import { openNoteInPanel } from '../shared/notesPanel.js';
import { reward } from '../shared/rewards.js';
import { sfx } from '../modes/arvore/lib/sound.js';
import { tx, getLocale } from '../i18n/index.jsx';

const play = (n) => {
  try {
    sfx.play(n);
  } catch {
    /* sem som */
  }
};
const brDate = (d) => d.toLocaleDateString(getLocale());
// separa a pergunta (citação) da resposta (parágrafos) de uma reflexão
const splitReflection = (html) => {
  try {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    const bq = doc.querySelector('blockquote');
    const q = bq ? bq.textContent.trim() : '';
    if (bq) bq.remove();
    doc.querySelectorAll('small').forEach((x) => x.closest('p') && x.closest('p').remove());
    const a = [...doc.body.querySelectorAll('p, li, h1, h2, h3')].map((x) => x.textContent.trim()).filter(Boolean).join(' ');
    return { q, a: a || doc.body.textContent.trim() };
  } catch {
    return { q: '', a: plainText(html || '') };
  }
};

function EspelhoWindow() {
  const store = useNeuronios();
  const [rev, setRev] = useState(0);
  const today = dayKey();
  const data = useMemo(() => readEspelho(), [rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const questions = useMemo(() => questionsForToday(), []);
  const [qi, setQi] = useState(0);
  const [text, setText] = useState('');
  const [extra, setExtra] = useState(false); // responder outra depois da de hoje
  const [saved, setSaved] = useState(null);
  const taRef = useRef(null);
  const q = questions[qi % questions.length];
  const doneToday = data.days[today];
  const streak = espelhoStreak(data.days);
  const skills = useMemo(() => readProfile().skills || [], []);
  const qSkill = q && q.skillIds[0] ? skills.find((s) => s.id === q.skillIds[0]) : null;
  const mentioned = useMemo(() => skillsMentioned(text).filter((s) => !qSkill || s.id !== qSkill.id), [text, qSkill]);

  const history = useMemo(
    () =>
      store.notes
        .filter((n) => (n.tags || []).includes(REFLEXAO_TAG))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, 30),
    [store.notes]
  );

  // reflexões antigas (que eram neurônios soltos) vão para a pasta
  useEffect(() => {
    organizeReflections(store);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setEspelhoOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  const asking = !doneToday || extra;
  useEffect(() => {
    if (asking && taRef.current) taRef.current.focus();
  }, [asking, qi]);

  const another = () => {
    play('tick');
    setQi((i) => (i + 1) % questions.length);
  };

  const save = () => {
    const answer = text.trim();
    if (!answer || !q) return;
    const linked = [...(qSkill ? [qSkill] : []), ...mentioned];
    const paras = answer
      .split(/\n{2,}|\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join('');
    const skillLine = linked.length ? `<p><small>🎯 ${linked.map((s) => escapeHtml(s.title || s.name)).join(' · ')}</small></p>` : '';
    // fica no editor de notas, na pasta "🪞 Reflexões" (fora do mapa dos Neurônios)
    const note = store.addNote({
      title: tx('Reflexão · {v1}', { v1: brDate(new Date()) }),
      emoji: '🪞',
      tags: [REFLEXAO_TAG],
      isNeuron: false,
      folderId: reflexaoFolder(store).id,
      content: `<blockquote><b>${escapeHtml(q.text)}</b></blockquote>${paras}${skillLine}`
    });
    store.updateNote(note.id, { keepNote: true, ...(linked[0] ? { skillId: linked[0].id } : {}) });
    const cur = readEspelho();
    const first = !cur.days[today];
    writeEspelho({ ...cur, days: { ...cur.days, [today]: { q: tx(q.text), noteId: note.id, at: new Date().toISOString(), n: ((cur.days[today] && cur.days[today].n) || 0) + 1 } } });
    if (first) reward({ tickets: 3, reason: tx('🪞 Reflexão do dia'), key: `espelho-${today}` });
    play('coin');
    setSaved({ id: note.id, first });
    setText('');
    setExtra(false);
    setQi((i) => (i + 1) % questions.length);
    setRev((r) => r + 1);
  };

  const openNote = (id) => {
    play('open');
    setEspelhoOpen(false);
    openNoteInPanel(id);
  };

  return (
    <div className="es-backdrop" onPointerDown={(e) => e.target === e.currentTarget && setEspelhoOpen(false)}>
      <div className="es-window" role="dialog" aria-label={tx('Espelho')}>
        <header className="es-top">
          <span className="es-title">{tx('🪞 Espelho')}</span>
          {streak > 0 && (
            <span className="es-streak" title={tx('Dias seguidos com reflexão')}>
              🔥 {streak} {streak === 1 ? tx('dia') : tx('dias')}
            </span>
          )}
          <button type="button" className="es-close nr-window-close" onClick={() => setEspelhoOpen(false)} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
            ✕
          </button>
        </header>

        <div className="es-body">
          {saved && (
            <div className="es-saved">
              {tx('✨ Reflexão guardada nos Neurônios com a tag')} <b>#{REFLEXAO_TAG}</b>
              {saved.first ? ' · 🎟️ +3' : ''}.
              <button type="button" className="es-link" onClick={() => openNote(saved.id)}>
                {tx('Abrir a nota')}
              </button>
            </div>
          )}

          {asking && q ? (
            <section className="es-ask">
              <div className="es-q-head">
                <small>{doneToday ? tx('Mais uma reflexão') : tx('Pergunta de hoje')}</small>
                {q.why && <span className="es-why">{q.why}</span>}
                {qSkill && <span className="es-skill">🎯 {qSkill.title || qSkill.name}</span>}
              </div>
              <h3 className="es-q">{tx(q.text)}</h3>
              <textarea
                ref={taRef}
                className="es-answer"
                rows={5}
                value={text}
                placeholder={tx('Escreva com calma, do seu jeito. Só você vai ler.')}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    save();
                  }
                }}
              />
              {mentioned.length > 0 && <small className="es-mention">{tx('Também vai ligar a:')} {mentioned.map((s) => s.title || s.name).join(', ')}</small>}
              <div className="es-actions">
                <button type="button" className="es-btn ghost" onClick={another} title={tx('Trocar a pergunta')}>
                  {tx('🔄 Outra pergunta')}
                </button>
                {doneToday && (
                  <button type="button" className="es-btn ghost" onClick={() => (setExtra(false), setText(''))}>
                    {tx('Cancelar')}
                  </button>
                )}
                <button type="button" className="es-btn primary" disabled={!text.trim()} onClick={save} title={tx('Guardar (Ctrl+Enter)')}>
                  {tx('🪞 Guardar reflexão')}
                </button>
              </div>
            </section>
          ) : (
            <section className="es-done">
              <div className="es-done-ico">🌙</div>
              <p>
                <b>{tx('Reflexão de hoje feita.')}</b> {tx('Volte amanhã para uma nova pergunta.')}
              </p>
              <small>“{doneToday && doneToday.q}”</small>
              <div className="es-actions center">
                {doneToday && doneToday.noteId && store.byId.get(doneToday.noteId) && (
                  <button type="button" className="es-btn" onClick={() => openNote(doneToday.noteId)}>
                    {tx('Ver a minha resposta')}
                  </button>
                )}
                <button type="button" className="es-btn ghost" onClick={() => (play('tick'), setExtra(true), setSaved(null))}>
                  {tx('✍️ Responder mais uma')}
                </button>
              </div>
            </section>
          )}

          <section className="es-history">
            <h4>{tx('Reflexões anteriores')} {history.length > 0 && <em>{history.length}</em>}</h4>
            {history.length === 0 ? (
              <p className="es-empty">{tx('As suas respostas aparecem aqui — e também nos Neurônios, com a tag #')}{REFLEXAO_TAG}.</p>
            ) : (
              <ul>
                {history.map((n) => {
                  const { q: hq, a: ha } = splitReflection(n.content);
                  return (
                    <li key={n.id}>
                      <button type="button" onClick={() => openNote(n.id)}>
                        <span className="es-h-date">{n.createdAt ? brDate(new Date(n.createdAt)) : ''}</span>
                        {hq && <span className="es-h-q">{hq}</span>}
                        <span className="es-h-text">{ha.slice(0, 160)}{ha.length > 160 ? '…' : ''}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default function Espelho() {
  const open = useEspelhoOpen();
  return open ? <EspelhoWindow /> : null;
}
