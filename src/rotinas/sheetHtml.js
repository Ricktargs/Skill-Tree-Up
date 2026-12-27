// =========================================================
// 📋 PLANILHA DE ROTINAS EM HTML (para colocar dentro das Notas e do Quadro)
// O bloco guarda só o modo (semana ou mês); o conteúdo é refeito com as
// rotinas atuais toda vez que a nota/quadro aparece.
// =========================================================
import { dayOn, getRotinas, localDay, slotsOn } from './rotinasStore.js';
import { spanOf } from './timeText.js';
import { isIconUrl } from '../shared/Emo.jsx';
import { tx } from '../i18n/index.jsx';
import './sheetHtml.css';

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const emo = (v) => (isIconUrl(v) ? `<img class="note-icon-img" src="${esc(v)}" alt="">` : esc(v || ''));
const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const valid = (r) => !r.disabled && Boolean(spanOf(r));

/** o miolo da planilha (semana: horários × dias · mês: calendário) */
export function rotinasSheetInner(mode = 'week', routines = getRotinas().data.routines) {
  const list = routines.filter(valid);
  const today = localDay();
  const now = new Date();
  if (!list.length) return '<div class="rts-empty">' + tx('Nenhuma rotina ainda. Crie uma nas Rotinas.') + '</div>';
  if (mode === 'month') {
    const y = now.getFullYear();
    const m = now.getMonth();
    const n = new Date(y, m + 1, 0).getDate();
    const lead = (new Date(y, m, 1).getDay() + 6) % 7;
    let cells = [tx('Seg'), tx('Ter'), tx('Qua'), tx('Qui'), tx('Sex'), tx('Sáb'), tx('Dom')].map((w) => `<b class="rts-wd">${w}</b>`).join('');
    cells += '<span></span>'.repeat(lead);
    for (let d = 1; d <= n; d += 1) {
      const dk = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const rs = list.filter((r) => dayOn(r, dk)).sort((a, b) => String(a.start).localeCompare(String(b.start)));
      cells += `<div class="rts-day${dk === today ? ' today' : ''}"><i>${d}</i>${rs
        .map((r) => `<span class="rts-chip" style="--rt:${esc(r.color)}">${emo(r.emoji)} ${esc(r.name)}</span>`)
        .join('')}</div>`;
    }
    return `<div class="rts-title">${tx('Rotinas')} · ${tx(MONTHS[m])} ${y}</div><div class="rts-month">${cells}</div>`;
  }
  // semana (de segunda a domingo)
  const mon = new Date(now);
  mon.setHours(12, 0, 0, 0);
  mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return { dk: localDay(d.getTime()), wd: d.getDay(), n: d.getDate() };
  });
  const mins = list.map(spanOf).flatMap((x) => (x.night ? [0, 1440] : [x.start, x.end]));
  const first = Math.floor(Math.min(...mins) / 60);
  const last = Math.ceil(Math.max(...mins) / 60);
  let html = `<div class="rts-title">${tx('Rotinas · semana de {v1} a {v2}', { v1: days[0].n, v2: days[6].n })}</div><table class="rts-week"><thead><tr><th></th>${days
    .map((d) => `<th class="${d.dk === today ? 'today' : ''}">${tx(WD[d.wd])} <small>${d.n}</small></th>`)
    .join('')}</tr></thead><tbody>`;
  for (let h = first; h < last; h += 1) {
    html += `<tr><th>${String(h).padStart(2, '0')}:00</th>`;
    days.forEach((d) => {
      const here = list.flatMap((r) => slotsOn(r, d.dk)).filter((x) => x.start < (h + 1) * 60 && x.end > h * 60);
      html += `<td class="${d.dk === today ? 'today' : ''}">${here
        .map(({ r, start, tail }) => {
          const startsHere = !tail && Math.floor(start / 60) === h;
          return `<span class="rts-chip${startsHere ? '' : ' cont'}" style="--rt:${esc(r.color)}">${emo(r.emoji)}${startsHere ? ` ${esc(r.name)}` : ''}</span>`;
        })
        .join('')}</td>`;
    });
    html += '</tr>';
  }
  return `${html}</tbody></table>`;
}

/** o bloco para a nota (não editável; clicar abre a Planilha nas Rotinas) */
export const rotinasFigureHtml = (mode = 'week') =>
  `<figure class="nr-rotinas" contenteditable="false" data-rotinas="${mode === 'month' ? 'month' : 'week'}">${rotinasSheetInner(mode)}</figure>`;

/** redesenha os blocos de planilha de um elemento (ao abrir a nota) */
export const refreshRotinasBlocks = (el) =>
  el.querySelectorAll('.nr-rotinas').forEach((f) => {
    f.setAttribute('contenteditable', 'false');
    f.innerHTML = rotinasSheetInner(f.getAttribute('data-rotinas') === 'month' ? 'month' : 'week');
  });
