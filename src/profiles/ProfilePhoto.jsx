// =========================================================
// 🖼️ FOTO DE PERFIL
// 8 retratos em pixel art feitos com os próprios personagens do app
// (Mago, Arqueiro, Guerreiro, Elfa, Mineiro, Fada e duas variações) ou uma imagem
// importada (reduzida para 192 px, fica salva no perfil e vai no backup).
// Sem foto: mostra o emoji do perfil, como antes.
// =========================================================
import React, { useMemo } from 'react';
import { HERO_CLASSES } from '../atualizacao2_0/HeroModels.js';
import { buildHero2D } from '../atualizacao2_0/Hero2D.js';
import { CellsSvg } from '../atualizacao2_0/Hero2DView.jsx';
import MoodIcon from '../shared/MoodIcon.jsx';

const lookOf = (cls) => (HERO_CLASSES.find((c) => c.id === cls) || HERO_CLASSES[0]).look;

export const PIX_PORTRAITS = [
  { id: 'wizard', name: 'Mago', cls: 'wizard', bg: '#4c1d95' },
  { id: 'archer', name: 'Arqueiro', cls: 'archer', bg: '#14532d' },
  { id: 'warrior', name: 'Guerreiro', cls: 'warrior', bg: '#7f1d1d' },
  { id: 'elf', name: 'Elfa', cls: 'elf', bg: '#065f46' },
  { id: 'miner', name: 'Mineiro', cls: 'miner', bg: '#5b3a1e' },
  { id: 'fairy', name: 'Fada', cls: 'fairy', bg: '#831843' },
  {
    id: 'rogue',
    name: 'Sombra',
    cls: 'archer',
    bg: '#111827',
    look: { hair: '#111111', outfit: '#1f2937', outfit2: '#0b1220', shirt: '#374151', pants: '#111827', trim: '#a78bfa' }
  },
  {
    id: 'paladin',
    name: 'Paladino',
    cls: 'warrior',
    bg: '#1e3a8a',
    look: { hair: '#facc15', outfit: '#1e40af', outfit2: '#1e3a8a', shirt: '#e0e7ff', pants: '#172554', trim: '#facc15' }
  }
];

export function PixPortrait({ id }) {
  const p = PIX_PORTRAITS.find((x) => x.id === id) || PIX_PORTRAITS[0];
  const cells = useMemo(() => buildHero2D(p.cls, { ...lookOf(p.cls), ...(p.look || {}) }), [p]);
  return (
    <span className="pf-pix" style={{ '--pix-bg': p.bg }}>
      <CellsSvg cells={cells} fine />
    </span>
  );
}

/** Foto do perfil (ou o emoji, se não tiver). */
export default function ProfilePhoto({ profile, className = '' }) {
  const ph = profile && profile.photo;
  if (ph && ph.kind === 'img' && ph.src) {
    return (
      <span className={`pf-photo ${className}`}>
        <img src={ph.src} alt="" draggable={false} />
      </span>
    );
  }
  if (ph && ph.kind === 'pix') {
    return (
      <span className={`pf-photo ${className}`}>
        <PixPortrait id={ph.id} />
      </span>
    );
  }
  return (
    <span className={`pf-photo emoji ${className}`}>
      <MoodIcon value={profile && profile.avatar} />
    </span>
  );
}

/** Imagem do PC → quadrado de 192 px (recorte central), em data URL leve. */
export function importPhoto(file, S = 192) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('not-image'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = S;
      c.height = S;
      const ctx = c.getContext('2d');
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - side) / 2;
      const sy = (img.naturalHeight - side) / 2;
      // pixel art pequena continua nítida
      ctx.imageSmoothingEnabled = side >= S;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, S, S);
      URL.revokeObjectURL(url);
      let out = c.toDataURL('image/webp', 0.86);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', 0.86);
      resolve(out);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('load'));
    };
    img.src = url;
  });
}
