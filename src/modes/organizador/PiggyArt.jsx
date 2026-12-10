// =========================================================
// 🐷 Porquinho de vidro: o dinheiro (notas e moedas) sobe por dentro
// conforme a meta do cofrinho. Sem meta: enche pelo valor guardado
// em relação ao maior cofrinho (só para dar a ideia).
// =========================================================
import React, { useId } from 'react';

// moedas e notas dentro do porquinho (x, y, tipo) — só aparecem abaixo do nível do dinheiro
const STUFF = [
  [30, 80, 'c'], [44, 83, 'n'], [58, 79, 'c'], [72, 82, 'c'], [86, 78, 'n'],
  [36, 70, 'n'], [52, 68, 'c'], [66, 71, 'n'], [80, 67, 'c'], [94, 70, 'c'],
  [28, 58, 'c'], [42, 56, 'n'], [57, 55, 'c'], [71, 57, 'c'], [86, 54, 'n'],
  [38, 44, 'c'], [53, 42, 'n'], [68, 44, 'c'], [82, 41, 'c'], [60, 32, 'c']
];

export default function PiggyArt({ pct = 0, color = '#e64980', size = 72, label = true }) {
  const id = useId().replace(/:/g, '');
  const p = Math.max(0, Math.min(1, pct || 0));
  // nível do dinheiro: de y=88 (vazio) até y=24 (cheio)
  const level = 88 - p * 64;
  return (
    <svg className="og-piggy-art" width={size} height={size * 0.82} viewBox="0 0 124 102" aria-hidden="true">
      <defs>
        <clipPath id={`pb${id}`}>
          <ellipse cx="60" cy="58" rx="44" ry="33" />
          <ellipse cx="102" cy="55" rx="13" ry="12" />
        </clipPath>
        <linearGradient id={`pm${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8ce99a" />
          <stop offset="1" stopColor="#2b8a3e" />
        </linearGradient>
        <radialGradient id={`pg${id}`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.04" />
        </radialGradient>
      </defs>
      {/* pernas e rabinho (atrás do vidro) */}
      {[34, 50, 72, 88].map((x) => (
        <rect key={x} x={x - 6} y="82" width="12" height="14" rx="4" fill={color} opacity="0.55" />
      ))}
      <path d="M17 52 q-10 -4 -8 -12 q2 -6 8 -2" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" opacity="0.75" />
      {/* dinheiro lá dentro */}
      <g clipPath={`url(#pb${id})`}>
        <rect x="0" y={level} width="124" height={102 - level} fill={`url(#pm${id})`} opacity="0.9" />
        {p > 0 && <path d={`M0 ${level} q15 -3 31 0 t31 0 t31 0 t31 0`} fill="none" stroke="#d3f9d8" strokeWidth="2" opacity="0.8" />}
        {STUFF.filter(([, y]) => y > level + 3).map(([x, y, k], i) =>
          k === 'c' ? (
            <g key={i}>
              <circle cx={x} cy={y} r="5" fill="#fcc419" stroke="#e67700" strokeWidth="1.2" />
              <text x={x} y={y + 2.2} fontSize="6" textAnchor="middle" fill="#a35d00" fontWeight="900">
                $
              </text>
            </g>
          ) : (
            <g key={i} transform={`rotate(${(i * 23) % 30 - 15} ${x} ${y})`}>
              <rect x={x - 8} y={y - 4} width="16" height="8" rx="1.5" fill="#69db7c" stroke="#2b8a3e" strokeWidth="1" />
              <circle cx={x} cy={y} r="2" fill="none" stroke="#2b8a3e" strokeWidth="0.8" />
            </g>
          )
        )}
      </g>
      {/* corpo de vidro */}
      <ellipse cx="60" cy="58" rx="44" ry="33" fill={`url(#pg${id})`} stroke={color} strokeWidth="3" />
      {/* orelha */}
      <path d="M78 30 l6 -14 l8 16" fill={color} fillOpacity="0.35" stroke={color} strokeWidth="3" strokeLinejoin="round" />
      {/* focinho */}
      <ellipse cx="104" cy="56" rx="11" ry="10" fill={`url(#pg${id})`} stroke={color} strokeWidth="3" />
      <ellipse cx="100.5" cy="56" rx="1.8" ry="2.6" fill={color} />
      <ellipse cx="107.5" cy="56" rx="1.8" ry="2.6" fill={color} />
      {/* olho e fenda das moedas */}
      <circle cx="86" cy="44" r="3" fill="#1f130a" />
      <circle cx="87" cy="43" r="1" fill="#fff" />
      <rect x="46" y="23" width="20" height="4.5" rx="2.2" fill="#1f130a" opacity="0.75" />
      {/* brilho do vidro */}
      <path d="M30 40 q8 -12 24 -14" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.5" />
      {label && (
        <text x="60" y="64" fontSize="15" fontWeight="900" textAnchor="middle" fill="#fff" stroke="#1f130a" strokeWidth="3" paintOrder="stroke">
          {Math.round(p * 100)}%
        </text>
      )}
    </svg>
  );
}
