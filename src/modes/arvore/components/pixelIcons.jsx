// =========================================================
// Ícone de um item na tela. Os desenhos ficam no iconArt.js.
// =========================================================
import React from 'react';
import { iconGrid, iconUrl } from './iconArt.js';
export { drawItem, iconGrid, iconUrl } from './iconArt.js';

/** Ícone em pixel do item (ou null se não tiver desenho). */
export function PixelIcon({ id, className = '' }) {
  if (!iconGrid(id)) return null;
  return <img className={`pw-px-icon ${String(id).startsWith('big:') ? 'big' : ''} ${className}`} src={iconUrl(id)} alt="" aria-hidden="true" draggable={false} />;
}
export const hasPixelIcon = (id) => Boolean(iconGrid(id));
