// =========================================================
// 🏦 ÍCONES DOS BANCOS — redondinhos e compactos
// Feitos aqui (cores e sigla de cada banco), sem baixar logos oficiais.
// Também dá para usar um emoji ou importar uma imagem (logo de verdade).
// account.logo = id do banco · account.logoImg = imagem importada
// =========================================================
import React, { useRef } from 'react';
import EmojiTableButton from '../../shared/EmojiTableButton.jsx';
import { importPhoto } from '../../profiles/ProfilePhoto.jsx';
import { tx } from '../../i18n/index.jsx';

export const BANK_BRANDS = [
  { id: 'nubank', name: 'Nubank', bg: '#820ad1', fg: '#fff', mark: 'nu', color: '#820ad1' },
  { id: 'mercadopago', name: 'Mercado Pago', bg: 'transparent', fg: '#fff', mark: 'MP', color: '#009ee3', svg: 'mp' },
  { id: 'picpay', name: 'PicPay', bg: '#11c76f', fg: '#fff', mark: 'Pic', color: '#11c76f' },
  { id: 'inter', name: 'Inter', bg: '#ff7a00', fg: '#fff', mark: 'inter', color: '#ff7a00' },
  { id: 'itau', name: 'Itaú', bg: '#ec7000', fg: '#003399', mark: 'itaú', color: '#ec7000' },
  { id: 'bradesco', name: 'Bradesco', bg: '#cc092f', fg: '#fff', mark: 'b', color: '#cc092f' },
  { id: 'santander', name: 'Santander', bg: '#ec0000', fg: '#fff', mark: 'S', color: '#ec0000' },
  { id: 'bb', name: 'Banco do Brasil', bg: '#fcfc30', fg: '#003da5', mark: 'BB', color: '#f2d600' },
  { id: 'caixa', name: 'Caixa', bg: '#005ca9', fg: '#f39200', mark: 'X', color: '#005ca9' },
  { id: 'c6', name: 'C6 Bank', bg: '#1f1f1f', fg: '#fff', mark: 'C6', color: '#3a3a3a' },
  { id: 'pagbank', name: 'PagBank', bg: '#1bb99a', fg: '#fff', mark: 'Pag', color: '#1bb99a' },
  { id: 'neon', name: 'Neon', bg: '#00d5ff', fg: '#06243a', mark: 'neon', color: '#00b8e0' },
  { id: 'next', name: 'Next', bg: '#00e05a', fg: '#0b1f12', mark: 'nxt', color: '#00c853' },
  { id: 'btg', name: 'BTG Pactual', bg: '#0d1e3d', fg: '#fff', mark: 'btg', color: '#1e3a6e' },
  { id: 'sicoob', name: 'Sicoob', bg: '#003641', fg: '#00ae9d', mark: 'S', color: '#00ae9d' },
  { id: 'sicredi', name: 'Sicredi', bg: '#3fa110', fg: '#fff', mark: 'S', color: '#3fa110' },
  { id: 'original', name: 'Original', bg: '#00a651', fg: '#fff', mark: 'O', color: '#00a651' },
  { id: 'iti', name: 'iti', bg: '#ff4b8c', fg: '#fff', mark: 'iti', color: '#ff4b8c' },
  { id: 'xp', name: 'XP', bg: '#111', fg: '#ffd400', mark: 'XP', color: '#2a2a2a' },
  { id: 'wallet', name: 'Carteira', bg: '#2f9e44', fg: '#fff', mark: '👛', color: '#2f9e44' },
  { id: 'cash', name: 'Dinheiro', bg: '#e9f5db', fg: '#2b8a3e', mark: '💵', color: '#40c057' }
];
// Mercado Pago: oval azul, contorno azul-escuro e o aperto de mãos (desenhado aqui, sem fundo branco)
function MercadoPagoSvg({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="og-blogo-svg" aria-label={tx('Mercado Pago')}>
      <ellipse cx="32" cy="32" rx="30" ry="22" fill="#2d3277" />
      <ellipse cx="32" cy="32" rx="27" ry="19" fill="#00b1ea" />
      <path d="M7 31.5 C15 31 20 30 23 27.5 L31 24.5 C35.5 23 39.5 23.5 43 26 L57 31" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
      <path d="M8 34 C13 31 18 29 23 28.5 L30.5 25.5 C34 24.2 37.5 24.5 41 26.8 L56 31.5 L56 35.5 L46 34 C44.5 38.5 40.5 41.5 35 41.8 C29.5 42 25 40 21 37.6 L8 37.5 Z" fill="#fff" stroke="#2d3277" strokeWidth="2" strokeLinejoin="round" />
      <path d="M24.5 29 C27.5 32.6 32 33 35.5 29.8" fill="none" stroke="#2d3277" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M26 35.2 L29.6 38.2 M29.2 33.6 L33.4 37.4 M32.8 32.2 L37.4 36.2 M36.6 31 L40.6 34.2" stroke="#2d3277" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export const brandOf = (acc) => (acc && acc.logo ? BANK_BRANDS.find((b) => b.id === acc.logo) : null);

/** Ícone redondo do banco (imagem importada › marca › emoji) */
export function BankLogo({ acc, size = 34 }) {
  const b = brandOf(acc);
  const st = { width: size, height: size, fontSize: Math.round(size * (b && b.mark.length > 2 ? 0.3 : 0.42)) };
  if (acc && acc.logoImg) return <img className="og-blogo img" src={acc.logoImg} alt="" style={st} />;
  if (b && b.svg === 'mp') return <span className="og-blogo bare" style={{ width: size, height: size }} title={b.name}><MercadoPagoSvg size={size} /></span>;
  if (b)
    return (
      <span className="og-blogo" style={{ ...st, background: b.bg, color: b.fg }} title={b.name}>
        {b.mark}
      </span>
    );
  return (
    <span className="og-blogo emoji" style={{ ...st, fontSize: Math.round(size * 0.55) }}>
      {(acc && acc.emoji) || '🏦'}
    </span>
  );
}

/** Escolher o ícone: bancos prontos, emoji ou imagem */
export function BankLogoPicker({ acc, onPick }) {
  const file = useRef(null);
  return (
    <div className="og-blogo-picker">
      <span className="og-lbl">{tx('Ícone do banco')}</span>
      <div className="og-blogo-grid">
        {BANK_BRANDS.map((b) => (
          <button key={b.id} type="button" className={acc.logo === b.id && !acc.logoImg ? 'on' : ''} onClick={() => onPick({ logo: b.id, logoImg: null, color: b.color, ...(acc.name === 'Novo banco' || !acc.name ? { name: b.name } : {}) })} title={tx(b.name)}>
            <BankLogo acc={{ logo: b.id }} size={34} />
            <small>{tx(b.name)}</small>
          </button>
        ))}
      </div>
      <div className="og-row">
        <EmojiTableButton className="og-btn" label={<span>{tx('😀 Usar emoji')}</span>} onPick={(v) => onPick({ emoji: v, logo: null, logoImg: null })} />
        <button type="button" className="og-btn" onClick={() => file.current && file.current.click()}>
          {tx('⇪ Importar imagem')}
        </button>
        {(acc.logo || acc.logoImg) && (
          <button type="button" className="og-link" onClick={() => onPick({ logo: null, logoImg: null })}>
            {tx('tirar ícone')}
          </button>
        )}
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files && e.target.files[0];
            e.target.value = '';
            if (!f) return;
            try {
              const img = await importPhoto(f, 96);
              onPick({ logoImg: img, logo: null });
            } catch {
              /* imagem inválida */
            }
          }}
        />
      </div>
    </div>
  );
}
