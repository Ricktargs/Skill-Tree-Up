// =========================================================
// 💎 DIAMANTE — o ícone dos diamantes do ORBE-G
// Lapidação brilhante: faces em degradê azul-celeste (luz vindo do
// alto à esquerda), um reflexo que atravessa a pedra de vez em quando
// e dois brilhinhos que piscam de leve. Sem animação para quem pede
// menos movimento.
// =========================================================
import React, { useId } from 'react';
import './diamondIcon.css';

// pontos da pedra: topo (A, M, B), cintura (L, P, Q, R) e a ponta (C)
const A = '17 13';
const M = '32 13';
const B = '47 13';
const L = '5 25';
const P = '24 25';
const Q = '40 25';
const R = '59 25';
const C = '32 58';
const tri = (...pts) => `M${pts.join(' L')} Z`;

// estrelinha de 4 pontas em (x, y)
const spark = (x, y, r) => {
  const k = r * 0.22;
  return `M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r} Z`;
};

export default function DiamondIcon({ size = 22, className = '', title = null, animated = true }) {
  const id = useId().replace(/:/g, '');
  const g = (n) => `od${id}${n}`;
  return (
    <svg
      className={`orbe-diamond ${animated ? 'is-animated' : ''} ${className}`}
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : 'true'}
    >
      <defs>
        <linearGradient id={g('crown')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0fbff" />
          <stop offset="1" stopColor="#8fdcfb" />
        </linearGradient>
        <linearGradient id={g('crown2')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#bdeeff" />
          <stop offset="1" stopColor="#47c2f5" />
        </linearGradient>
        <linearGradient id={g('pav1')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#9be3fd" />
          <stop offset="1" stopColor="#2aa7e6" />
        </linearGradient>
        <linearGradient id={g('pav2')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5ccdf8" />
          <stop offset="1" stopColor="#1784c9" />
        </linearGradient>
        <linearGradient id={g('pav3')} x1="1" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#2f9fe0" />
          <stop offset="1" stopColor="#0b5d9a" />
        </linearGradient>
        <linearGradient id={g('shine')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={g('clip')}>
          <path d={`M${A} L${B} L${R} L${C} L${L} Z`} />
        </clipPath>
      </defs>

      {/* sombra macia embaixo */}
      <ellipse cx="32" cy="60" rx="14" ry="2.2" fill="#0b3b63" opacity="0.25" />

      <g stroke="#0a4f80" strokeWidth="1.1" strokeLinejoin="round" strokeOpacity="0.55">
        {/* coroa */}
        <path d={tri(L, A, P)} fill={`url(#${g('crown')})`} />
        <path d={tri(A, M, P)} fill="#dff6ff" />
        <path d={tri(M, Q, P)} fill={`url(#${g('crown2')})`} />
        <path d={tri(M, B, Q)} fill="#9fe2fd" />
        <path d={tri(B, R, Q)} fill="#5ccdf8" />
        {/* pavilhão */}
        <path d={tri(L, P, C)} fill={`url(#${g('pav1')})`} />
        <path d={tri(P, Q, C)} fill={`url(#${g('pav2')})`} />
        <path d={tri(Q, R, C)} fill={`url(#${g('pav3')})`} />
      </g>

      {/* reflexos fixos */}
      <path d="M11 23 L18 15 L20 17 L14 24 Z" fill="#ffffff" opacity="0.75" />
      <path d="M27 30 L30 30 L31 46 Z" fill="#ffffff" opacity="0.35" />

      {/* contorno */}
      <path d={`M${A} L${B} L${R} L${C} L${L} Z`} fill="none" stroke="#0a4f80" strokeWidth="1.6" strokeLinejoin="round" />

      {/* reflexo que atravessa a pedra */}
      <g clipPath={`url(#${g('clip')})`}>
        <rect className="od-sweep" x="-30" y="0" width="16" height="64" fill={`url(#${g('shine')})`} transform="skewX(-20)" />
      </g>

      {/* brilhinhos */}
      <path className="od-spark od-s1" d={spark(52, 8, 5)} fill="#ffffff" />
      <path className="od-spark od-s2" d={spark(9, 38, 3.4)} fill="#e0f7ff" />
    </svg>
  );
}
