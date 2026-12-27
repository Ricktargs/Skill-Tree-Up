// =========================================================
// 🎓 EDITOR DO CERTIFICADO (com prévia ao vivo)
// Abre pela configuração da habilidade, pela aba 🎓 Certificados
// (Conquistas) ou sozinho quando a habilidade chega ao nível máximo.
// `onChange(skillNovo)` devolve a habilidade com o certificado mudado.
// =========================================================
import React, { useEffect, useMemo, useState } from 'react';
import './certificate.css';
import { DEFAULT_TEXT, TEMPLATES, certFileName, certOf, certPdfBlob, certPngBlob, isoDay, issueCert, readCertProfile, renderCertSvg, resolveCert, skillFirstXp, skillStart, writeCertProfile } from './certificate.js';
import { readProfile } from '../shared/activity.js';
import { readProfileValue } from '../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../shared/activeProfile.js';
import { saveBlobFile } from '../shared/saveFile.js';
import { ask } from '../shared/Dialog.jsx';
import { sfx } from '../modes/arvore/lib/sound.js';
import { tx, getLocale } from '../i18n/index.jsx';

const play = (n) => {
  try {
    sfx.play(n);
  } catch {
    /* sem som */
  }
};

/** Tudo o que o desenho precisa ler fora da habilidade. */
export function certContext() {
  const prof = readProfile();
  const fc = readProfileValue('rpg_flashcards_v1', getActiveProfileId(), {}) || {};
  return { profile: readCertProfile(), xpHistory: prof.xpHistory || [], flashDecks: fc.decks || [], flashCards: fc.cards || [] };
}

/** Prévia do certificado (SVG desenhado na hora). */
export function CertPreview({ skill, ctx, preview = true, className = '' }) {
  const { svg, W, H } = useMemo(() => renderCertSvg(resolveCert(skill, { ...ctx, preview })), [skill, ctx, preview]);
  return <div className={`cert-preview ${className}`} style={{ aspectRatio: `${W} / ${H}` }} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export async function downloadCert(skill, ctx, kind) {
  const cert = resolveCert(skill, { ...ctx, preview: true });
  const blob = kind === 'pdf' ? await certPdfBlob(cert) : await certPngBlob(cert);
  await saveBlobFile(certFileName(cert, kind), blob, { title: tx('Certificado'), question: tx('Onde salvar o certificado?') });
}

function Toggle({ on, onChange, label, hint }) {
  return (
    <label className="cert-toggle">
      <input type="checkbox" checked={Boolean(on)} onChange={(e) => onChange(e.target.checked)} />
      <span className="cert-switch" aria-hidden="true" />
      <span className="cert-toggle-text">
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

export default function CertificateEditor({ skill, onChange, onClose, celebrate = false }) {
  const [profile, setProfile] = useState(readCertProfile);
  const [busy, setBusy] = useState('');
  const ctx = useMemo(() => ({ ...certContext(), profile }), [profile]);
  const c = certOf(skill);
  const level = Number(skill.level) || 0;
  const max = Number(skill.maxLevel) || 10;
  const done = level >= max;

  // Esc fecha
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const set = (patch) => onChange({ ...skill, certificate: { ...c, ...patch } });
  const setShow = (k, v) => set({ show: { ...c.show, [k]: v } });
  const setProf = (patch) => {
    const next = { ...profile, ...patch };
    setProfile(next);
    writeCertProfile(next);
  };

  const issue = async () => {
    if (!done) {
      const ok = await ask({
        icon: '🎓',
        title: tx('Emitir antes de concluir?'),
        message: tx('"{v1}" está no nível {level} de {max}. O certificado sai com a data de hoje.', { v1: skill.title || skill.name, level, max }),
        yes: tx('Emitir mesmo assim')
      });
      if (!ok) return;
    }
    play('coin');
    onChange(issueCert({ ...skill, certificate: { ...c, enabled: true } }));
  };
  const revoke = async () => {
    const ok = await ask({ icon: '↩️', title: tx('Cancelar a emissão?'), message: tx('O certificado volta a ser uma prévia. A data e o código de registro serão gerados de novo na próxima emissão.'), yes: tx('Cancelar emissão'), danger: true });
    if (!ok) return;
    set({ issuedAt: null, code: '', endDate: '' });
  };
  const download = async (kind) => {
    setBusy(kind);
    try {
      await downloadCert(skill, ctx, kind);
      play('tick');
    } finally {
      setBusy('');
    }
  };

  const start = skillStart(skill) || skillFirstXp(skill, ctx.xpHistory);

  return (
    <div className="cert-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cert-window" role="dialog" aria-label={tx('Certificado da habilidade')}>
        <header className="cert-top">
          <span className="cert-title">{tx('🎓 Certificado ·')} {skill.title || skill.name}</span>
          <button type="button" className="cert-close nr-window-close" onClick={onClose} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
            ✕
          </button>
        </header>

        {celebrate && c.issuedAt && (
          <div className="cert-celebrate">
            🎉 <b>{tx('Parabéns!')}</b> {tx('Você concluiu')} <b>{skill.title || skill.name}</b> {tx('e ganhou o seu certificado. Personalize e baixe quando quiser — ele fica guardado em 🏆 Conquistas → 🎓 Certificados.')}
          </div>
        )}

        <div className="cert-body">
          <div className="cert-side">
            <CertPreview skill={skill} ctx={ctx} />
            <div className="cert-status">
              {c.issuedAt ? (
                <span className="cert-badge ok">{tx('✅ Emitido em')} {new Date(c.issuedAt).toLocaleDateString(getLocale())}</span>
              ) : (
                <span className="cert-badge">
                  {done ? tx('🏁 Habilidade concluída · ainda não emitido') : tx('⏳ Prévia · nível {level} de {max}', { level, max })}
                </span>
              )}
            </div>
            <div className="cert-actions">
              {!c.issuedAt ? (
                <button type="button" className="cert-btn primary" onClick={issue}>
                  {tx('🎓 Emitir certificado')}
                </button>
              ) : (
                <button type="button" className="cert-btn ghost" onClick={revoke}>
                  {tx('↩️ Cancelar emissão')}
                </button>
              )}
              <button type="button" className="cert-btn" disabled={Boolean(busy)} onClick={() => download('pdf')}>
                {busy === 'pdf' ? '⏳' : '📄'} PDF
              </button>
              <button type="button" className="cert-btn" disabled={Boolean(busy)} onClick={() => download('png')}>
                {busy === 'png' ? '⏳' : '🖼️'} {tx('Imagem')}
              </button>
            </div>
            {!c.issuedAt && <small className="cert-note">{tx('Baixar antes de emitir sai com a marca “prévia”.')}</small>}
          </div>

          <div className="cert-form">
            <section className="cert-sec">
              <Toggle on={c.enabled} onChange={(v) => set({ enabled: v })} label={tx('Certificado nesta habilidade')} hint={tx('Aparece em Conquistas → Certificados')} />
              <Toggle on={c.enabled && c.auto} onChange={(v) => set({ auto: v, enabled: v ? true : c.enabled })} label={tx('Emitir sozinho ao concluir')} hint={tx('Quando chegar no nível {max}, o certificado sai com festa', { max })} />
            </section>

            <section className="cert-sec">
              <h4>{tx('Modelo')}</h4>
              <div className="cert-templates">
                {TEMPLATES.map((t) => (
                  <button key={t.id} type="button" className={`cert-tpl ${c.template === t.id ? 'on' : ''}`} onClick={() => (play('tick'), set({ template: t.id }))} title={tx(t.hint)}>
                    <span>{t.icon}</span>
                    {tx(t.name)}
                  </button>
                ))}
              </div>
              <div className="cert-row">
                <div className="cert-seg" role="group" aria-label={tx('Orientação')}>
                  <button type="button" className={c.orient !== 'portrait' ? 'on' : ''} onClick={() => set({ orient: 'landscape' })}>
                    {tx('▭ Deitado')}
                  </button>
                  <button type="button" className={c.orient === 'portrait' ? 'on' : ''} onClick={() => set({ orient: 'portrait' })}>
                    {tx('▯ Em pé')}
                  </button>
                </div>
                <label className="cert-color" title={tx('Cor de destaque')}>
                  <input type="color" value={c.accent || skill.color || '#3b82f6'} onChange={(e) => set({ accent: e.target.value })} />
                  {tx('Cor')}
                </label>
                {c.accent && (
                  <button type="button" className="cert-link" onClick={() => set({ accent: '' })}>
                    {tx('usar a da habilidade')}
                  </button>
                )}
                <label className="cert-emoji">
                  {tx('Ícone')}
                  <input value={c.emoji} maxLength={4} placeholder={skill.emoji || '🎓'} onChange={(e) => set({ emoji: e.target.value })} />
                </label>
              </div>
            </section>

            <section className="cert-sec">
              <h4>{tx('Textos')}</h4>
              <label className="cert-field">
                <span>{tx('Seu nome completo')} <small>{tx('(vale para todos os certificados)')}</small></span>
                <input value={profile.fullName} placeholder={tx('Ex.: Maria Fernanda da Silva')} onChange={(e) => setProf({ fullName: e.target.value })} />
              </label>
              <label className="cert-field">
                <span>{tx('Nome só neste certificado')} <small>{tx('(opcional)')}</small></span>
                <input value={c.name} placeholder={profile.fullName || tx('Usa o nome completo acima')} onChange={(e) => set({ name: e.target.value })} />
              </label>
              <label className="cert-field">
                <span>{tx('Título')}</span>
                <input value={c.title} placeholder={tx('Certificado de Conclusão')} onChange={(e) => set({ title: e.target.value })} />
              </label>
              <label className="cert-field">
                <span>{tx('Nome da habilidade no certificado')}</span>
                <input value={c.skillName} placeholder={skill.title || skill.name} onChange={(e) => set({ skillName: e.target.value })} />
              </label>
              <label className="cert-field">
                <span>
                  {tx('Texto')}
                  {c.text && (
                    <button type="button" className="cert-link" onClick={() => set({ text: '' })}>
                      {tx('voltar ao padrão')}
                    </button>
                  )}
                </span>
                <textarea rows={3} value={c.text || DEFAULT_TEXT} onChange={(e) => set({ text: e.target.value === DEFAULT_TEXT ? '' : e.target.value })} />
                <small className="cert-hint">
                  {tx('Use')} <code>{'{habilidade}'}</code> <code>{'{nivel}'}</code> <code>{'{max}'}</code> <code>{'{inicio}'}</code> <code>{'{fim}'}</code> <code>{'{periodo}'}</code> <code>{'{horas}'}</code> <code>{'{nome}'}</code> {tx('— viram os dados de verdade.')}
                </small>
              </label>
            </section>

            <section className="cert-sec">
              <h4>{tx('Datas e números')}</h4>
              <div className="cert-grid2">
                <label className="cert-field">
                  <span>{tx('Início')}</span>
                  <input type="date" value={c.startDate || isoDay(start)} onChange={(e) => set({ startDate: e.target.value })} />
                </label>
                <label className="cert-field">
                  <span>{tx('Conclusão')}</span>
                  <input type="date" value={c.endDate} onChange={(e) => set({ endDate: e.target.value })} />
                </label>
              </div>
              <label className="cert-field">
                <span>{tx('Horas dedicadas')} <small>{tx('(opcional)')}</small></span>
                <input value={c.hours} placeholder={tx('Ex.: 40')} onChange={(e) => set({ hours: e.target.value })} />
              </label>
              <div className="cert-checks">
                {[
                  ['dates', 'Datas'],
                  ['stats', 'Números da jornada'],
                  ['signature', 'Assinatura'],
                  ['seal', 'Selo'],
                  ['code', 'Código de registro']
                ].map(([k, label]) => (
                  <label key={k}>
                    <input type="checkbox" checked={c.show[k] !== false} onChange={(e) => setShow(k, e.target.checked)} /> {tx(label)}
                  </label>
                ))}
              </div>
            </section>

            <section className="cert-sec">
              <h4>{tx('Assinatura')}</h4>
              <div className="cert-grid2">
                <label className="cert-field">
                  <span>{tx('Quem assina')}</span>
                  <input value={c.signer || profile.signer} placeholder={profile.fullName || tx('Seu nome')} onChange={(e) => (setProf({ signer: e.target.value }), set({ signer: '' }))} />
                </label>
                <label className="cert-field">
                  <span>{tx('Linha de baixo')}</span>
                  <input value={c.signerRole || profile.signerRole} placeholder={tx('ORBE-G · Reino do Conhecimento')} onChange={(e) => (setProf({ signerRole: e.target.value }), set({ signerRole: '' }))} />
                </label>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
