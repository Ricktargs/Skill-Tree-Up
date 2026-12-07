import { describe, expect, it } from 'vitest';
import { parseQuickTask } from './quickParse.js';

// 2026-12-07 é uma segunda-feira
const T = '2026-12-07';
const p = (s) => parseQuickTask(s, T);

describe('adição inteligente', () => {
  it('texto simples fica igual', () => expect(p('Comprar pão')).toMatchObject({ title: 'Comprar pão', found: false, dueDate: '' }));
  it('amanhã às 14h', () => expect(p('Pagar conta amanhã às 14h')).toMatchObject({ title: 'Pagar conta', dueDate: '2026-12-08', dueTime: '14:00', found: true }));
  it('hoje 18:30', () => expect(p('Ligar pro João hoje 18:30')).toMatchObject({ title: 'Ligar pro João', dueDate: T, dueTime: '18:30' }));
  it('depois de amanhã', () => expect(p('Prova depois de amanhã')).toMatchObject({ title: 'Prova', dueDate: '2026-12-09' }));
  it('dia da semana (próxima ocorrência; hoje = semana que vem)', () => {
    expect(p('Dentista sexta')).toMatchObject({ title: 'Dentista', dueDate: '2026-12-11' });
    expect(p('Reunião na segunda 9h')).toMatchObject({ title: 'Reunião', dueDate: '2026-12-14', dueTime: '09:00' });
  });
  it('dd/mm e dia N', () => {
    expect(p('Natal 25/12')).toMatchObject({ title: 'Natal', dueDate: '2026-12-25' });
    expect(p('Aluguel dia 5')).toMatchObject({ title: 'Aluguel', dueDate: '2027-01-05' });
    expect(p('Viagem 10/01')).toMatchObject({ dueDate: '2027-01-10' });
  });
  it('em N dias / semana que vem', () => {
    expect(p('Renovar em 3 dias')).toMatchObject({ title: 'Renovar', dueDate: '2026-12-10' });
    expect(p('Revisar semana que vem')).toMatchObject({ dueDate: '2026-12-14' });
  });
  it('só horário: vale para hoje', () => expect(p('Remédio 22h')).toMatchObject({ title: 'Remédio', dueDate: T, dueTime: '22:00' }));
  it('repetição diária com vezes', () => expect(p('Beber água todo dia 8x')).toMatchObject({ title: 'Beber água', isRecurring: true, recurrenceType: 'daily', recurrenceCount: 8, dueDate: '' }));
  it('toda segunda e quarta às 7h', () => expect(p('Academia toda segunda e quarta às 7h')).toMatchObject({ title: 'Academia', isRecurring: true, recurrenceType: 'weekly', recurrenceDays: [1, 3], dueTime: '07:00', dueDate: '' }));
  it('todo mês dia 10', () => expect(p('Pagar internet todo mês dia 10')).toMatchObject({ title: 'Pagar internet', isRecurring: true, recurrenceType: 'monthly', recurrenceDays: [10] }));
  it('não confunde números do título', () => {
    expect(p('Ler 20 páginas')).toMatchObject({ title: 'Ler 20 páginas', found: false });
    expect(p('Comprar 2x pão')).toMatchObject({ title: 'Comprar 2x pão', found: false });
    expect(p('Sextante novo')).toMatchObject({ title: 'Sextante novo', found: false });
  });
  it('só data, sem título: não entende', () => expect(p('amanhã 14h')).toMatchObject({ title: 'amanhã 14h', found: false }));
});
