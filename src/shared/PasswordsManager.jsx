// =========================================================
// 🔐 SENHAS (Configurações)
// Lista tudo o que tem senha: quadros e pastas do Kanban, notas e
// pastas de notas. A senha nunca fica guardada (só a "impressão
// digital" SHA-256 com sal), então ninguém consegue vê-la — nem aqui.
// Trocar ou tirar sempre pede a senha atual; 5 erros seguidos
// bloqueiam novas tentativas por 30 s.
// =========================================================
import React, { useState } from 'react';
import { tx } from '../i18n/index.jsx';
import { useNeuronios } from '../modes/neuronios/store.js';
import { askChangeLock, askRemoveLock, isUnlocked, relockAll, relockId, useLocks } from './locks.js';

const KINDS = {
  board: { icon: '🗂️', label: 'Quadro do Kanban', of: 'do quadro', the: 'o quadro' },
  boardFolder: { icon: '📂', label: 'Pasta de quadros', of: 'da pasta', the: 'a pasta' },
  note: { icon: '📝', label: 'Nota', of: 'da nota', the: 'a nota' },
  folder: { icon: '📁', label: 'Pasta de notas', of: 'da pasta', the: 'a pasta' }
};

export default function PasswordsManager({ click = () => {} }) {
  const store = useNeuronios();
  useLocks();
  const [filter, setFilter] = useState('');
  const [msg, setMsg] = useState(null);

  const items = [
    ...(store.boards || []).filter((x) => x.lock).map((x) => ({ kind: 'board', item: x, name: x.title })),
    ...(store.boardFolders || []).filter((x) => x.lock).map((x) => ({ kind: 'boardFolder', item: x, name: x.name })),
    ...(store.folders || []).filter((x) => x.lock).map((x) => ({ kind: 'folder', item: x, name: x.name })),
    ...(store.notes || []).filter((x) => x.lock).map((x) => ({ kind: 'note', item: x, name: x.title }))
  ];
  const q = filter.trim().toLowerCase();
  const shown = q ? items.filter((x) => String(x.name || '').toLowerCase().includes(q)) : items;
  const openCount = items.filter((x) => isUnlocked(x.item.id)).length;

  const save = (kind, id, lock) => {
    const patch = (x) => {
      if (x.id !== id) return x;
      if (lock) return { ...x, lock };
      const copy = { ...x };
      delete copy.lock;
      return copy;
    };
    if (kind === 'board') store.setBoards((l) => l.map(patch));
    else if (kind === 'boardFolder') store.setBoardFolders((l) => l.map(patch));
    else if (kind === 'folder') store.updateFolder(id, { lock: lock || null });
    else store.updateNote(id, { lock: lock || null });
  };

  const change = async ({ kind, item }) => {
    click();
    const lock = await askChangeLock(item, KINDS[kind].of);
    if (!lock) return;
    save(kind, item.id, lock);
    setMsg({ ok: true, text: tx('Senha de “{n}” trocada.', { n: item.title || item.name }) });
  };
  const remove = async ({ kind, item }) => {
    click();
    if (!(await askRemoveLock(item, KINDS[kind].of))) return;
    save(kind, item.id, null);
    setMsg({ ok: true, text: tx('“{n}” ficou sem senha.', { n: item.title || item.name }) });
  };

  return (
    <div className="pw-mgr">
      <div className="pw-mgr-safe">
        <span aria-hidden="true">🛡️</span>
        <p>
          {tx('As senhas nunca ficam guardadas: só uma “impressão digital” criptografada (SHA-256 com sal). Por isso ninguém consegue vê-las, nem aqui. Para trocar ou tirar, é preciso digitar a senha atual. Errou 5 vezes seguidas? Espere 30 segundos.')}
        </p>
      </div>

      {items.length > 3 && (
        <input className="pw-mgr-search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={tx('Buscar pelo nome…')} />
      )}

      {msg && <p className={`pw-mgr-msg ${msg.ok ? 'ok' : ''}`}>{msg.text}</p>}

      {!items.length ? (
        <p className="pw-mgr-empty">{tx('Nada tem senha ainda. Para bloquear, use o botão direito (ou o ⋯) num quadro, pasta ou nota e escolha “Bloquear”.')}</p>
      ) : (
        <div className="pw-mgr-list">
          {shown.map((x) => {
            const k = KINDS[x.kind];
            const opened = isUnlocked(x.item.id);
            return (
              <div key={`${x.kind}_${x.item.id}`} className="pw-mgr-row">
                <span className="pw-mgr-ico" aria-hidden="true">
                  {x.item.emoji || k.icon}
                </span>
                <div className="pw-mgr-txt">
                  <b>{x.name || tx('Sem título')}</b>
                  <small>
                    {tx(k.label)} · {opened ? tx('aberta agora') : tx('trancada')}
                  </small>
                </div>
                <div className="pw-mgr-btns">
                  {opened && (
                    <button type="button" onClick={() => (click(), relockId(x.item.id))} title={tx('Trancar agora')}>
                      {tx('Trancar')}
                    </button>
                  )}
                  <button type="button" onClick={() => change(x)}>
                    {tx('Trocar senha')}
                  </button>
                  <button type="button" className="danger" onClick={() => remove(x)}>
                    {tx('Tirar senha')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {openCount > 0 && (
        <button type="button" className="pw-mgr-lockall" onClick={() => (click(), relockAll(), setMsg({ ok: true, text: tx('Tudo trancado de novo.') }))}>
          {tx('Trancar tudo agora')} ({openCount})
        </button>
      )}
    </div>
  );
}

