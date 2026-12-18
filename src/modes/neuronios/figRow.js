// =========================================================
// FOTOS, GRÁFICOS E PLANILHAS LADO A LADO na nota: vizinhos com data-align="row" ficam
// na mesma linha, quantas couberem na largura; o que não cabe desce.
// =========================================================
const KINDS = 'figure.nr-fig, .nr-chart, .nr-rotinas';
/** gráfico ou Planilha de Rotinas (o resto é foto) */
export const isPanel = (f) => f.classList.contains('nr-chart') || f.classList.contains('nr-rotinas');
const isPhoto = (f) => Boolean(f) && f.nodeType === 1 && f.matches(KINDS) && (isPanel(f) || Boolean(f.querySelector('img')));
export const isRow = (f) => isPhoto(f) && f.dataset.align === 'row';
const gapOf = (f) => (isPanel(f) ? 1 : 0); // espaço entre gráficos na fileira (% da linha)
const isEmptyP = (n) =>
  (n.nodeType === 3 && !n.textContent.trim()) ||
  (n.nodeType === 1 && /^(P|DIV|BR)$/.test(n.tagName) && !n.textContent.replace(/\u00a0/g, ' ').trim() && !n.querySelector('img, a, svg, table, figure, iframe, video, hr'));
export const figWidth = (f) => {
  const w = parseFloat(f && f.style.width);
  return w >= 10 && w <= 100 ? w : f && isPanel(f) ? 100 : 70;
};

const MAX_PER_LINE = 6; // mais que isso, a foto fica pequena demais: desce para a próxima linha

/** foto logo ao lado (pulando linhas vazias). dir: 'previousSibling' | 'nextSibling' */
export function neighborPhoto(f, dir) {
  let n = f[dir];
  while (n && isEmptyP(n)) n = n[dir];
  return isPhoto(n) ? n : null;
}

/** as fotos que estão na MESMA linha da tela que f */
function sameLine(f) {
  if (!isRow(f)) return [f];
  const top = f.getBoundingClientRect().top;
  const out = [f];
  for (const dir of ['previousSibling', 'nextSibling']) {
    let n = f[dir];
    while (isRow(n) && Math.abs(n.getBoundingClientRect().top - top) < 4) {
      out.push(n);
      n = n[dir];
    }
  }
  return out;
}

/** põe a foto f ao lado de target ('left' | 'right'). Se a linha encher, as fotos dela dividem a largura. */
export function joinRow(f, target, side) {
  if (!f || !target || f === target) return;
  const line = sameLine(target).filter((x) => x !== f);
  // linhas vazias entre as duas (o parágrafo que nasce embaixo de cada foto) separariam a fileira
  const dir = side === 'left' ? 'previousSibling' : 'nextSibling';
  if (neighborPhoto(target, dir) === f) while (target[dir] !== f) target[dir].remove();
  else if (side === 'left') target.before(f);
  else target.after(f);
  f.dataset.align = 'row';
  target.dataset.align = 'row';
  const total = [...line, f].reduce((sum, x) => sum + figWidth(x) + gapOf(x), 0);
  const n = line.length + 1;
  if (total > 100 && n <= MAX_PER_LINE) {
    const w = Math.floor(100 / n);
    [...line, f].forEach((x) => {
      x.style.width = `${w - gapOf(x)}%`;
    });
  } else if (total > 100) f.style.width = `${figWidth(target)}%`;
  [...line, f].forEach((x) => isPanel(x) && (x.style.marginLeft = '')); // na fileira a posição é a da linha
}

/** soltando em (x, y): está em cima do lado esquerdo/direito de alguma foto? */
export function rowTargetAt(root, x, y, moving) {
  if (!root || !isPhoto(moving)) return null;
  const photos = [...root.querySelectorAll(KINDS)].filter((f) => f !== moving && f.parentNode === root && isPhoto(f));
  for (const f of photos) {
    const r = (isPanel(f) ? f : f.querySelector('img')).getBoundingClientRect();
    if (y < r.top || y > r.bottom) continue;
    const slack = 30; // um pouquinho para fora da foto também vale
    if (x < r.left - slack || x > r.right + slack) continue;
    const edge = Math.max(24, r.width * 0.35);
    if (x <= r.left + edge) return { el: f, side: 'left', line: { left: r.left - 3, top: r.top, height: r.height } };
    if (x >= r.right - edge) return { el: f, side: 'right', line: { left: r.right - 1, top: r.top, height: r.height } };
  }
  return null;
}
