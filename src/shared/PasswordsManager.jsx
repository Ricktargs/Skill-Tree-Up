// =========================================================
// 🔐 COFRE DE SENHAS (Configurações → Senhas)
// Trancado por padrão: a lista (quadros, pastas e notas com senha) só
// aparece depois de digitar a senha do cofre. Aberto, cada item tem
// "👁 Exibir senha" (mostra por alguns segundos), Trocar e Tirar.
// Fechou a seção: o cofre tranca de novo. Detalhes da criptografia em vault.js.
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import { tx } from '../i18n/index.jsx';
import RtIcon from '../rotinas/RtIcon.jsx';
import { ask, askPassword } from './Dialog.jsx';
import { useNeuronios } from '../modes/neuronios/store.js';
import { askChangeLock, askRemoveLock, isUnlocked, relockAll, relockId, useLocks } from './locks.js';
import { createVault, hasVault, openVault, resetVault, revealVault, vaultHas, vaultSupported } from './vault.js';

const KINDS = {
  board: { icon: 'board', label: 'Quadro do Kanban', of: 'do quadro' },
  boardFolder: { icon: 'folder', label: 'Pasta de quadros', of: 'da pasta' },
  note: { icon: 'note', label: 'Nota', of: 'da nota' },
  folder: { icon: 'folder', label: 'Pasta de notas', of: 'da pasta' }
};
const SHOW_MS = 6000;

export default function PasswordsManager({ click = () => {} }) {
  const store = useNeuronios();
  useLocks();
  const [key, setKey] = useState(null); // chave do cofre aberto (só na memória)
  const [exists, setExists] = useState(hasVault);
  const [filter, setFilter] = useState('');
  const [msg, setMsg] = useState(null);
  const [shown, setShown] = useState({}); // id -> senha visível agora
  const [, force] = useState(0);
  const timers = useRef({});
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const items = [
    ...(store.boards || []).filter((x) => x.lock).map((x) => ({ kind: 'board', item: x, name: x.title })),
    ...(store.boardFolders || []).filter((x) => x.lock).map((x) => ({ kind: 'boardFolder', item: x, name: x.name })),
    ...(store.folders || []).filter((x) => x.lock).map((x) => ({ kind: 'folder', item: x, name: x.name })),
    ...(store.notes || []).filter((x) => x.lock).map((x) => ({ kind: 'note', item: x, name: x.title }))
  ];

  // ---------- cofre trancado / novo ----------
  const create = async () => {
    click();
    let made = null;
    const pw = await askPassword({
      icon: '🔐',
      title: tx('Criar a senha do cofre'),
      message: tx('Ela abre o cofre e mostra as senhas guardadas. De 4 a 64 caracteres. Guarde bem: sem ela, as cópias do cofre não podem ser lidas.'),
      yes: tx('Criar cofre'),
      isNew: true
    });
    if (pw == null) return;
    try {
      made = await createVault(pw);
    } catch {
      setMsg({ ok: false, text: tx('Não deu para criar o cofre neste aparelho.') });
      return;
    }
    setExists(true);
    setKey(made);
    setMsg({ ok: true, text: tx('Cofre criado! Toda senha que você criar, abrir ou trocar fica guardada aqui.') });
  };
  const unlock = async () => {
    click();
    let opened = null;
    const pw = await askPassword({
      icon: '🔐',
      title: tx('Abrir o cofre'),
      message: tx('Digite a senha do cofre.'),
      yes: tx('Abrir'),
      auto: true,
      check: async (v) => {
        opened = await openVault(v);
        return Boolean(opened);
      }
    });
    if (pw == null || !opened) return;
    setKey(opened);
    setMsg(null);
  };
  const lockVault = () => {
    click();
    setKey(null);
    setShown({});
    setMsg(null);
  };
  const forgot = async () => {
    click();
    const ok = await ask({
      title: tx('Recomeçar o cofre?'),
      message: tx('As cópias guardadas no cofre serão apagadas e você cria uma senha nova. Os bloqueios dos quadros, pastas e notas continuam iguais (com as mesmas senhas).'),
      yes: tx('Recomeçar'),
      danger: true
    });
    if (!ok) return;
    resetVault();
    setExists(false);
    setKey(null);
    setShown({});
  };

  if (!vaultSupported())
    return <p className="pw-mgr-empty">{tx('Este aparelho não tem a criptografia necessária para o cofre.')}</p>;

  if (!key)
    return (
      <div className="pw-mgr pw-vault-closed">
        <div className="pw-vault-lock" aria-hidden="true">
          <RtIcon name="lock" size={32} />
        </div>
        <b>{exists ? tx('Cofre trancado') : tx('Crie o seu cofre de senhas')}</b>
        <p>
          {exists
            ? tx('As pastas, quadros e notas com senha só aparecem depois de digitar a senha do cofre.')
            : tx('O cofre guarda uma cópia criptografada das suas senhas, para você poder ver e trocar quando precisar. Só a senha do cofre abre.')}
        </p>
        <button type="button" className="pw-vault-btn" onClick={exists ? unlock : create}>
          {exists ? tx('Abrir o cofre') : tx('Criar senha do cofre')}
        </button>
        {exists && (
          <button type="button" className="pw-vault-forgot" onClick={forgot}>
            {tx('Esqueci a senha do cofre')}
          </button>
        )}
        {msg && <p className={`pw-mgr-msg ${msg.ok ? 'ok' : ''}`}>{msg.text}</p>}
      </div>
    );

  // ---------- cofre aberto ----------
  const q = filter.trim().toLowerCase();
  const list = q ? items.filter((x) => String(x.name || '').toLowerCase().includes(q)) : items;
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
    setShown((s) => ({ ...s, [item.id]: undefined }));
    setMsg({ ok: true, text: tx('Senha de “{n}” trocada.', { n: item.title || item.name }) });
    setTimeout(() => force((n) => n + 1), 300);
  };
  const remove = async ({ kind, item }) => {
    click();
    if (!(await askRemoveLock(item, KINDS[kind].of))) return;
    save(kind, item.id, null);
    setMsg({ ok: true, text: tx('“{n}” ficou sem senha.', { n: item.title || item.name }) });
  };
  const reveal = async ({ item }) => {
    click();
    if (shown[item.id]) {
      setShown((s) => ({ ...s, [item.id]: undefined }));
      return;
    }
    const pw = await revealVault(key, item.id, item.lock.hash);
    if (!pw) {
      setMsg({ ok: false, text: tx('A senha de “{n}” ainda não está no cofre: desbloqueie o item uma vez (ou troque a senha aqui) para guardá-la.', { n: item.title || item.name }) });
      return;
    }
    setShown((s) => ({ ...s, [item.id]: pw }));
    clearTimeout(timers.current[item.id]);
    timers.current[item.id] = setTimeout(() => setShown((s) => ({ ...s, [item.id]: undefined })), SHOW_MS);
  };

  return (
    <div className="pw-mgr">
      <div className="pw-mgr-safe open">
        <RtIcon name="unlock" size={20} />
        <p>{tx('Cofre aberto. Ele tranca sozinho ao fechar esta janela. As senhas aparecem só por alguns segundos.')}</p>
        <button type="button" className="pw-vault-mini" onClick={lockVault}>
          {tx('Trancar cofre')}
        </button>
      </div>

      {items.length > 3 && <input className="pw-mgr-search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={tx('Buscar pelo nome…')} />}
      {msg && <p className={`pw-mgr-msg ${msg.ok ? 'ok' : ''}`}>{msg.text}</p>}

      {!items.length ? (
        <p className="pw-mgr-empty">{tx('Nada tem senha ainda. Para bloquear, use o botão direito (ou o ⋯) num quadro, pasta ou nota e escolha “Bloquear”.')}</p>
      ) : (
        <div className="pw-mgr-list">
          {list.map((x) => {
            const k = KINDS[x.kind];
            const opened = isUnlocked(x.item.id);
            const saved = vaultHas(x.item.id, x.item.lock.hash);
            const visible = shown[x.item.id];
            return (
              <div key={`${x.kind}_${x.item.id}`} className="pw-mgr-row">
                <span className="pw-mgr-ico" aria-hidden="true">
                  {x.item.emoji || <RtIcon name={k.icon} size={17} />}
                </span>
                <div className="pw-mgr-txt">
                  <b>{x.name || tx('Sem título')}</b>
                  <small>
                    {tx(k.label)} · {opened ? tx('aberta agora') : tx('trancada')}
                  </small>
                  <span className={`pw-secret ${visible ? 'on' : ''} ${saved ? '' : 'missing'}`}>
                    {visible ? visible : saved ? '••••••' : tx('não guardada no cofre')}
                  </span>
                </div>
                <div className="pw-mgr-btns">
                  <button type="button" className={`pw-eye ${visible ? 'on' : ''}`} onClick={() => reveal(x)} title={saved ? tx('Exibir senha por alguns segundos') : tx('Desbloqueie o item uma vez para guardar a senha no cofre')}>
                    <RtIcon name="eye" size={14} /> {visible ? tx('Esconder') : tx('Exibir senha')}
                  </button>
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
