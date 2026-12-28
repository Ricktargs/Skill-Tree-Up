// =========================================================
// DESENHO DO CONTROLE E DO TECLADO (Configurações › Santuário)
// Mostra onde fica cada botão: os que estão em `lit` brilham.
// =========================================================
import { PAD_NAMES, keyName } from './controls.js';

const FACE = { 0: '#4caf50', 1: '#e5484a', 2: '#3f83e8', 3: '#e8b93f' };
const on = (lit, id) => `im-b ${lit.has(id) ? 'lit' : ''}`;

/** Controle de Xbox, visto de frente. `lit` = números dos botões (-1 = o analógico esquerdo, para correr). */
export function PadMap({ lit, label }) {
  const round = (n, x, y, r) => (
    <g key={n} className={on(lit, n)} data-b={n} style={FACE[n] && { '--c': FACE[n] }}>
      <circle cx={x} cy={y} r={r} />
      <text x={x} y={y}>{PAD_NAMES[n]}</text>
    </g>
  );
  const box = (n, x, y, w, h, r = 5) => (
    <g key={n} className={on(lit, n)} data-b={n}>
      <rect x={x} y={y} width={w} height={h} rx={r} />
      <text x={x + w / 2} y={y + h / 2}>{PAD_NAMES[n]}</text>
    </g>
  );
  const stick = (n, x, y) => (
    <g key={n} className={on(lit, n === 10 && lit.has(-1) ? -1 : n)} data-b={n}>
      <circle className="im-ring" cx={x} cy={y} r="20" />
      <circle cx={x} cy={y} r="14" />
      <text x={x} y={y}>{PAD_NAMES[n]}</text>
    </g>
  );
  return (
    <svg className="im-svg im-pad" viewBox="0 0 320 196" role="img" aria-label={label}>
      {box(6, 58, 4, 44, 20, 8)}
      {box(7, 218, 4, 44, 20, 8)}
      {box(4, 48, 27, 66, 14, 6)}
      {box(5, 206, 27, 66, 14, 6)}
      <path className="im-body" d="M82 44h156c22 0 34 12 41 32l25 74c8 26-6 40-22 38-14-2-22-14-34-30-6-8-12-11-22-11H94c-10 0-16 3-22 11-12 16-20 28-34 30-16 2-30-12-22-38l25-74c7-20 19-32 41-32z" />
      {stick(10, 88, 80)}
      {stick(11, 200, 120)}
      {box(12, 113, 97, 14, 17, 3)}
      {box(13, 113, 127, 14, 17, 3)}
      {box(14, 97, 113, 17, 14, 3)}
      {box(15, 126, 113, 17, 14, 3)}
      {box(8, 122, 74, 28, 13, 6)}
      {box(9, 170, 74, 28, 13, 6)}
      {round(3, 240, 61, 10.5)}
      {round(2, 220, 81, 10.5)}
      {round(1, 260, 81, 10.5)}
      {round(0, 240, 101, 10.5)}
    </svg>
  );
}

// cada fileira: [tecla, largura]; null = espaço vazio. As apagadas (sem código) são só desenho
const U = (s) => s.split(' ').map((c) => [`Key${c}`, 1]);
const N = (...a) => a.map((c) => [c, 1]);
const ROWS = [
  [['Backquote', 1, "'"], ...'1234567890'.split('').map((d) => [`Digit${d}`, 1, d]), ['Minus', 1, '-'], ['Equal', 1, '='], ['Backspace', 2, '←'], null, ...N('Insert', 'Home', 'PageUp'), null, ['NumLock', 1, 'Num'], ...N('NumpadDivide', 'NumpadMultiply'), ['NumpadSubtract', 1, '-']],
  [['Tab', 1.5, 'Tab'], ...U('Q W E R T Y U I O P'), ...N('BracketLeft', 'BracketRight'), ['Enter', 1.5, 'Enter'], null, ...N('Delete', 'End', 'PageDown'), null, ...N('Numpad7', 'Numpad8', 'Numpad9'), ['NumpadAdd', 1, '+']],
  [['CapsLock', 1.75, 'Caps'], ...U('A S D F G H J K L'), ...N('Semicolon', 'Quote', 'Backslash'), ['Enter', 1.25, ''], null, [null, 3], null, ...N('Numpad4', 'Numpad5', 'Numpad6'), ['NumpadAdd', 1, '']],
  [['ShiftLeft', 1.25], ['IntlBackslash', 1], ...U('Z X C V B N M'), ...N('Comma', 'Period', 'Slash', 'IntlRo'), ['ShiftRight', 1.75], null, [null, 1], ['ArrowUp', 1], [null, 1], null, ...N('Numpad1', 'Numpad2', 'Numpad3'), ['NumpadEnter', 1, 'Ent']],
  [['ControlLeft', 1.5, 'Ctrl'], ['MetaLeft', 1.25, 'Win'], ['AltLeft', 1.25, 'Alt'], ['Space', 7], ['AltRight', 1.25, 'Alt'], ['ContextMenu', 1.25, ''], ['ControlRight', 1.5, 'Ctrl'], null, ...N('ArrowLeft', 'ArrowDown', 'ArrowRight'), null, ['Numpad0', 2, '0'], ['NumpadDecimal', 1], ['NumpadEnter', 1, '']]
];
const SHORT = { Insert: 'Ins', Delete: 'Del', PageUp: 'PgU', PageDown: 'PgD', Semicolon: 'Ç', ShiftRight: 'Shift' };
const K = 25;
const KEYS = ROWS.flatMap((row, y) => {
  let x = 0;
  return row.flatMap((k) => {
    if (!k) {
      x += 0.4;
      return [];
    }
    const at = x;
    x += k[1];
    return k[0] ? [{ code: k[0], x: at * K, y: y * K, w: k[1] * K - 2, text: k[2] ?? SHORT[k[0]] ?? null }] : [];
  });
});

/** Teclado brasileiro com o numérico. `lit` = códigos das teclas; `used` = as que o jogo usa. */
export function KeyMap({ lit, used, label, tx }) {
  return (
    <svg className="im-svg im-keys" viewBox={`-3 -3 ${22.8 * K + 4} ${5 * K + 4}`} role="img" aria-label={label}>
      {KEYS.map((k) => (
        <g key={`${k.code}-${k.y}`} className={`${on(lit, k.code)} ${used.has(k.code) ? 'used' : ''}`} data-k={k.code}>
          <rect x={k.x} y={k.y} width={k.w} height={K - 2} rx="4" />
          <text x={k.x + k.w / 2} y={k.y + K / 2 - 1}>{k.text ?? tx(keyName(k.code)).replace(/^Num ?/, '')}</text>
        </g>
      ))}
    </svg>
  );
}
