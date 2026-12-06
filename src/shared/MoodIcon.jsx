// Emoji do humor/perfil: texto (emoji) ou imagem importada (data URL)
import React from 'react';

export const isImgIcon = (v) => typeof v === 'string' && v.startsWith('data:image/');

export default function MoodIcon({ value, className = '' }) {
  if (isImgIcon(value)) return <img className={`mood-img ${className}`} src={value} alt="" draggable={false} />;
  return <>{value || '🛡️'}</>;
}
