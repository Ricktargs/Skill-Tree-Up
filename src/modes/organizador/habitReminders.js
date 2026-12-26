// =========================================================
// ⏰ LEMBRETE DOS HÁBITOS
// A cada 30 s confere se algum hábito de hoje, ainda não feito, tem
// lembrete para este minuto. Avisa com a notificação do sistema (se
// permitida) e um som. Cada hábito avisa no máximo uma vez por dia.
// =========================================================
import { useEffect } from 'react';
import { getOrganizerRaw } from '../../shared/organizerData.js';
import { normalize, todayKey } from './store.js';
import { dueToday, habitDone, isDayOff } from './habits.js';
import { emoText } from '../../shared/Emo.jsx';

const sent = new Set();
export function useHabitReminders(pid, playSound) {
  useEffect(() => {
    const check = () => {
      const now = new Date();
      const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const today = todayKey();
      const data = normalize(getOrganizerRaw(pid));
      data.habits.forEach((h) => {
        if (!h.time || h.time !== hm) return;
        const k = `${pid}|${h.id}|${today}`;
        if (sent.has(k) || !dueToday(h, today, data.prefs.weekStart) || habitDone(h, today) || isDayOff(h, today)) return; // folga, férias ou justificado: não cobra
        sent.add(k);
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(`${emoText(h.emoji, '📝')} ${h.name}`, { body: h.goal ? `Meta de hoje: ${h.goal} ${h.unit || ''}`.trim() : 'Hora do seu hábito! Marque na janela de Missões (M).', silent: true });
          }
        } catch {
          /* sem notificação: fica só o som */
        }
        if (playSound) playSound('train');
      });
    };
    check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, [pid, playSound]);
}
