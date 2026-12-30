import { createContext } from 'react';

/** Pixels da tela que cada quadradinho da grade do personagem ocupa (0 = ainda não medido). */
export const Unit = createContext(0);

/** O tamanho mais perto de `s` em que cada quadradinho do personagem ocupa um número inteiro de pixels
    da tela: assim todos ficam iguais e nítidos em qualquer zoom. `k`: tamanho do personagem. */
export function crispScale(s, k = 1, dpr = window.devicePixelRatio || 1) {
  const now = s * k * dpr;
  // com 1 só pixel some detalhe: isso fica para quando ele já está mesmo bem pequeno
  return (now < 1.35 ? 1 : Math.max(2, Math.round(now))) / (k * dpr);
}
