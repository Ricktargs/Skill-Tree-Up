// =========================================================
// 👤 PERFIS — tela de "escolha seu personagem"
// Topo: o perfil ativo com nível, barra de XP e números.
// Cartões: cada perfil com cor própria (vem do emoji/nome), nível,
// XP, 💎 e habilidades. "Entrar" troca com uma animação de portal.
// Teclas 1–9 entram no perfil daquele número. Criar perfil é ali
// mesmo (sem outra janela) e a transferência de XP/habilidades
// escolhe o destino pelos avatares.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { tx } from '../i18n/index.jsx';
import { ask } from '../shared/Dialog.jsx';
import EmojiTableButton from '../shared/EmojiTableButton.jsx';
import { FloatingEmojis } from '../missions/MissionsPanel.jsx';
import MoodIcon, { isImgIcon } from '../shared/MoodIcon.jsx';
import ProfilePhoto, { PIX_PORTRAITS, PixPortrait, importPhoto } from './ProfilePhoto.jsx';
import './Profiles.css';
import { autoSnapshot } from '../shared/autoBackup.js';
import { IS_TOUCH } from '../shared/touch.js';

const QUICK_AVATARS = ['🛡️', '🧙‍♂️', '🦊', '🐉', '🦁', '🐺', '🦄', '🤖', '👾', '🥷', '🧑‍🚀', '🧑‍🎓', '🦸', '🐼', '🦀', '🌟'];

const hueOf = (s) => {
  let h = 7;
  for (const c of String(s || '')) h = (h * 31 + c.codePointAt(0)) % 360;
  return h;
};
const fmt = (n) => Number(n || 0).toLocaleString('pt-BR');

export default function ProfilesWindow({
  profiles = [],
  activeProfileId,
  getProfileStats,
  onSwitch,
  onCreate,
  onDelete,
  onUpdate,
  sendTransferRequest,
  onClose,
  playSound
}) {
  const click = () => playSound && playSound('click');
  const [portal, setPortal] = useState(null); // perfil para onde está indo
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState('🛡️');
  const [transfer, setTransfer] = useState(null); // { from, to, mode, step, msg }
  const [editing, setEditing] = useState(null); // { id, name, photo }
  const [photoErr, setPhotoErr] = useState('');
  const fileRef = useRef(null);
  const startEdit = (p) => {
    click();
    setTransfer(null);
    setPhotoErr('');
    setEditing({ id: p.id, name: p.name || '', photo: p.photo || null });
  };
  const saveEdit = () => {
    if (!editing || !editing.name.trim()) return;
    playSound && playSound('train');
    onUpdate && onUpdate(editing.id, { name: editing.name.trim(), photo: editing.photo || null });
    setEditing(null);
  };
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  // números de cada perfil (lê os dados uma vez por abertura)
  const idsKey = profiles.map((p) => p.id).join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stats = useMemo(() => Object.fromEntries(profiles.map((p) => [p.id, getProfileStats(p.id)])), [idsKey, activeProfileId]);
  const active = profiles.find((p) => p.id === activeProfileId) || profiles[0];
  const aStats = (active && stats[active.id]) || { xp: 0, level: 1, progress: 0, toNext: 0 };
  const floats = useMemo(() => {
    const list = profiles.map((p) => (isImgIcon(p.avatar) ? '✨' : p.avatar || '🛡️'));
    return [...list, '✨', '⭐', ...list];
  }, [profiles]);

  const enter = (p) => {
    if (!p || portal) return;
    if (p.id === activeProfileId) {
      click();
      onClose();
      return;
    }
    playSound && playSound('train');
    setPortal(p);
    timer.current = setTimeout(() => {
      onSwitch(p.id);
      onClose();
    }, 900);
  };

  // 1–9: entra no perfil daquele número
  useEffect(() => {
    const onKey = (e) => {
      const el = document.activeElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 9 && profiles[n - 1]) {
        e.preventDefault();
        enter(profiles[n - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const create = (e) => {
    if (e) e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    playSound && playSound('train');
    const fake = { id: '__new', name, avatar: newAvatar };
    setPortal(fake);
    timer.current = setTimeout(() => {
      onCreate(name, newAvatar);
      onClose();
    }, 900);
  };

  const remove = async (p) => {
    click();
    const ok = await ask({
      title: tx('Excluir o perfil "{name}"?', { name: p.name }),
      message: tx('Todos os dados desse perfil serão apagados.'),
      yes: tx('Excluir'),
      danger: true
    });
    if (!ok) return;
    // antes, uma cópia completa (Configurações → cópias automáticas)
    await autoSnapshot({ force: true }).catch(() => {});
    playSound && playSound('delete');
    onDelete(p.id);
  };

  const startTransfer = (p) => {
    click();
    setEditing(null);
    const other = profiles.find((x) => x.id !== p.id);
    setTransfer({ from: p.id, to: other ? other.id : null, mode: null, step: 'choose', msg: '' });
  };
  const sendTransfer = () => {
    if (!transfer || !transfer.to || !transfer.mode) return;
    const ok = sendTransferRequest(transfer.from, transfer.to, transfer.mode);
    const target = profiles.find((x) => x.id === transfer.to);
    if (ok) {
      playSound && playSound('train');
      setTransfer((t) => ({ ...t, step: 'sent', msg: tx('Carta enviada para "{name}"! O destino precisa aceitar a carta ✉️.', { name: target ? target.name : '' }) }));
    } else {
      playSound && playSound('error');
      setTransfer((t) => ({ ...t, step: 'error', msg: tx('Não foi possível enviar. Verifique se o perfil de origem possui XP.') }));
    }
  };

  const tFrom = transfer && profiles.find((x) => x.id === transfer.from);
  const tTo = transfer && profiles.find((x) => x.id === transfer.to);

  return (
    <div className="modal-backdrop high-z-backdrop pf-backdrop" onClick={() => (click(), onClose())}>
      <div className="pf-window" role="dialog" aria-label={tx('Perfis')} onClick={(e) => e.stopPropagation()} style={{ '--pf-h': hueOf(active && (active.avatar || active.name)) }}>
        <FloatingEmojis set={floats} count={14} />
        <button type="button" className="dh-close pf-close" onClick={() => (click(), onClose())} title={tx('Fechar (Esc)')}>
          ✕
        </button>

        {/* ---------- perfil ativo ---------- */}
        {active && (
          <header className="pf-hero">
            <div className="pf-hero-ava">
              <i className="pf-ring" aria-hidden="true" />
              <ProfilePhoto profile={active} />
              <b className="pf-lv">{aStats.level}</b>
            </div>
            <div className="pf-hero-info">
              <small className="pf-kicker">▶ {tx('Jogando agora')}</small>
              <h2>{active.name}</h2>
              <div className="pf-xpbar" title={`${fmt(aStats.xp)} XP`}>
                <span style={{ width: `${Math.round((aStats.progress || 0) * 100)}%` }} />
              </div>
              <small className="pf-xp-txt">
                {tx('Nível {n}', { n: aStats.level })} · {fmt(aStats.xp)} XP · {tx('faltam {n} XP para o próximo', { n: fmt(aStats.toNext) })}
              </small>
              <div className="pf-chips">
                <span>💎 {fmt(aStats.diamonds)}</span>
                <span>🛠 {aStats.skills} {tx('habilidades')}</span>
                {aStats.missionsTotal > 0 && (
                  <span>
                    📜 {aStats.missionsDone}/{aStats.missionsTotal} {tx('hoje')}
                  </span>
                )}
                {aStats.milestonesDone > 0 && <span>🏔️ {aStats.milestonesDone} {tx('marcos')}</span>}
              </div>
            </div>
          </header>
        )}

        {/* ---------- escolha ---------- */}
        <div className="pf-section-head">
          <h3>{tx('Escolha seu perfil')}</h3>
          {!IS_TOUCH && <small>{tx('Atalho: teclas 1 a 9')}</small>}
        </div>

        <div className="pf-grid">
          {profiles.map((p, i) => {
            const s = stats[p.id] || {};
            const isActive = p.id === activeProfileId;
            return (
              <div
                key={p.id}
                className={`pf-card ${isActive ? 'active' : ''} ${portal && portal.id === p.id ? 'going' : ''}`}
                style={{ '--h': hueOf(p.avatar || p.name), animationDelay: `${i * 0.05}s` }}
                onClick={() => enter(p)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), enter(p))}
              >
                <span className="pf-num">{i < 9 ? i + 1 : ''}</span>
                <div className="pf-tools" onClick={(e) => e.stopPropagation()}>
                  {profiles.length > 1 && (
                    <>
                      <button type="button" title={tx('Transferir XP / habilidades')} onClick={() => startTransfer(p)}>
                        ⇄
                      </button>
                      <button type="button" className="danger" title={tx('Excluir perfil')} onClick={() => remove(p)}>
                        ✕
                      </button>
                    </>
                  )}
                  <button type="button" className="pf-edit-btn" title={tx('Editar perfil (nome e foto)')} onClick={() => startEdit(p)}>
                    ✎
                  </button>
                </div>
                <div className="pf-ava">
                  <ProfilePhoto profile={p} />
                </div>
                <b className="pf-name">{p.name}</b>
                <small className="pf-sub">
                  {tx('Nível {n}', { n: s.level || 1 })} · {fmt(s.xp)} XP
                </small>
                <div className="pf-mini-bar">
                  <span style={{ width: `${Math.round((s.progress || 0) * 100)}%` }} />
                </div>
                <div className="pf-mini-chips">
                  <span title={tx('Diamantes')}>💎 {fmt(s.diamonds)}</span>
                  <span title={tx('Habilidades')}>🛠 {s.skills || 0}</span>
                </div>
                <span className={`pf-enter ${isActive ? 'on' : ''}`}>{isActive ? `● ${tx('Ativo')}` : `${tx('Entrar')} ›`}</span>
              </div>
            );
          })}

          {/* ---------- novo perfil ---------- */}
          {!creating ? (
            <button type="button" className="pf-card pf-new" onClick={() => (click(), setCreating(true), setNewName(''), setNewAvatar('🛡️'))}>
              <span className="pf-new-plus">＋</span>
              <b>{tx('Novo perfil')}</b>
              <small>{tx('Comece uma nova jornada')}</small>
            </button>
          ) : (
            <form className="pf-card pf-create" onSubmit={create} onClick={(e) => e.stopPropagation()} style={{ '--h': hueOf(newAvatar || newName) }}>
              <div className="pf-ava big">
                <span>{newAvatar}</span>
              </div>
              <input className="pf-input" autoFocus value={newName} maxLength={40} placeholder={tx('Nome do perfil')} onChange={(e) => setNewName(e.target.value)} />
              <div className="pf-avatar-pick">
                {QUICK_AVATARS.map((a) => (
                  <button key={a} type="button" className={newAvatar === a ? 'on' : ''} onClick={() => (click(), setNewAvatar(a))}>
                    {a}
                  </button>
                ))}
                <EmojiTableButton onPick={setNewAvatar} playSound={playSound} />
              </div>
              <div className="pf-create-btns">
                <button type="button" className="pf-btn" onClick={() => (click(), setCreating(false))}>
                  {tx('Cancelar')}
                </button>
                <button type="submit" className="pf-btn primary" disabled={!newName.trim()}>
                  {tx('Criar e entrar')}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* ---------- editar perfil ---------- */}
        {editing && (
          <div className="pf-transfer pf-edit" onClick={(e) => e.stopPropagation()}>
            <div className="pf-tr-head">
              <b>✎ {tx('Editar perfil')}</b>
              <button type="button" className="pf-btn ghost sm" onClick={() => (click(), setEditing(null))}>
                ✕
              </button>
            </div>
            <div className="pf-edit-top">
              <div className="pf-ava big">
                <ProfilePhoto profile={{ ...(profiles.find((x) => x.id === editing.id) || {}), photo: editing.photo }} />
              </div>
              <label className="pf-edit-name">
                <small>{tx('Nome')}</small>
                <input className="pf-input" value={editing.name} maxLength={40} onChange={(e) => setEditing((ed) => ({ ...ed, name: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && saveEdit()} />
              </label>
            </div>
            <small className="pf-label">{tx('Foto de perfil')}</small>
            <div className="pf-photo-grid">
              {PIX_PORTRAITS.map((px) => {
                const on = editing.photo && editing.photo.kind === 'pix' && editing.photo.id === px.id;
                return (
                  <button key={px.id} type="button" className={on ? 'on' : ''} onClick={() => (click(), setEditing((ed) => ({ ...ed, photo: { kind: 'pix', id: px.id } })))} title={tx(px.name)}>
                    <span className="pf-photo">
                      <PixPortrait id={px.id} />
                    </span>
                    <small>{tx(px.name)}</small>
                  </button>
                );
              })}
              <button type="button" className={`pf-photo-import ${editing.photo && editing.photo.kind === 'img' ? 'on' : ''}`} onClick={() => (click(), fileRef.current && fileRef.current.click())} title={tx('Importar uma imagem do seu computador ou celular')}>
                {editing.photo && editing.photo.kind === 'img' ? (
                  <span className="pf-photo">
                    <img src={editing.photo.src} alt="" />
                  </span>
                ) : (
                  <span className="pf-photo pf-photo-plus">⇪</span>
                )}
                <small>{tx('Importar')}</small>
              </button>
              <button type="button" className={!editing.photo ? 'on' : ''} onClick={() => (click(), setEditing((ed) => ({ ...ed, photo: null })))} title={tx('Usar o emoji do perfil')}>
                <span className="pf-photo emoji">
                  <MoodIcon value={(profiles.find((x) => x.id === editing.id) || {}).avatar} />
                </span>
                <small>{tx('Emoji')}</small>
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files && e.target.files[0];
                e.target.value = '';
                if (!f) return;
                try {
                  const src = await importPhoto(f);
                  setPhotoErr('');
                  setEditing((ed) => (ed ? { ...ed, photo: { kind: 'img', src } } : ed));
                } catch {
                  setPhotoErr(tx('Não deu para abrir essa imagem. Tente PNG, JPG ou WEBP.'));
                }
              }}
            />
            {photoErr && <p className="pf-tr-msg error">{photoErr}</p>}
            <div className="pf-create-btns">
              <button type="button" className="pf-btn" onClick={() => (click(), setEditing(null))}>
                {tx('Cancelar')}
              </button>
              <button type="button" className="pf-btn primary" disabled={!editing.name.trim()} onClick={saveEdit}>
                {tx('Salvar')}
              </button>
            </div>
          </div>
        )}

        {/* ---------- transferência ---------- */}
        {transfer && tFrom && (
          <div className="pf-transfer" onClick={(e) => e.stopPropagation()}>
            <div className="pf-tr-head">
              <b>⇄ {tx('Transferir de "{name}"', { name: tFrom.name })}</b>
              <button type="button" className="pf-btn ghost sm" onClick={() => (click(), setTransfer(null))}>
                ✕
              </button>
            </div>
            {transfer.step === 'sent' || transfer.step === 'error' ? (
              <>
                <p className={`pf-tr-msg ${transfer.step}`}>{transfer.msg}</p>
                <div className="pf-create-btns">
                  <button type="button" className="pf-btn primary" onClick={() => (click(), setTransfer(null))}>
                    {tx('OK')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="pf-tr-flow">
                  <span className="pf-tr-ava">
                    <ProfilePhoto profile={tFrom} />
                  </span>
                  <i className="pf-tr-arrow">›››</i>
                  <div className="pf-tr-targets">
                    {profiles
                      .filter((x) => x.id !== tFrom.id)
                      .map((x) => (
                        <button key={x.id} type="button" className={transfer.to === x.id ? 'on' : ''} onClick={() => (click(), setTransfer((t) => ({ ...t, to: x.id })))} title={x.name}>
                          <span className="pf-tr-mini">
                            <ProfilePhoto profile={x} />
                          </span>
                          <small>{x.name}</small>
                        </button>
                      ))}
                  </div>
                </div>
                <div className="pf-tr-modes">
                  <button type="button" className={transfer.mode === 'all' ? 'on' : ''} onClick={() => (click(), setTransfer((t) => ({ ...t, mode: 'all' })))}>
                    <b>🛠 {tx('Habilidades + XP')}</b>
                    <small>{tx('O XP só sai deste perfil quando o destino aceitar a carta ✉️.')}</small>
                  </button>
                  <button type="button" className={transfer.mode === 'xp_only' ? 'on' : ''} onClick={() => (click(), setTransfer((t) => ({ ...t, mode: 'xp_only' })))}>
                    <b>⚡ {tx('Apenas XP')}</b>
                    <small>{tx('Ao aceitar, o XP sai deste perfil remetente.')}</small>
                  </button>
                </div>
                <div className="pf-create-btns">
                  <button type="button" className="pf-btn" onClick={() => (click(), setTransfer(null))}>
                    {tx('Cancelar')}
                  </button>
                  <button type="button" className="pf-btn primary" disabled={!transfer.to || !transfer.mode} onClick={sendTransfer}>
                    ✉️ {tx('Enviar para {name}', { name: tTo ? tTo.name : '…' })}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ---------- animação de troca ---------- */}
        {portal && (
          <div className="pf-portal" style={{ '--h': hueOf(portal.avatar || portal.name) }} aria-live="polite">
            <div className="pf-portal-rings" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <span className="pf-portal-ava">{portal.photo || isImgIcon(portal.avatar) ? <ProfilePhoto profile={portal} /> : portal.avatar || '🛡️'}</span>
            <b>{portal.id === '__new' ? tx('Criando "{name}"…', { name: portal.name }) : tx('Entrando como {name}…', { name: portal.name })}</b>
          </div>
        )}
      </div>
    </div>
  );
}
