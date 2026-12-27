// noite automática do santuário: das 18:30 até as 6:00
const NIGHT_FROM = 18 * 60 + 30;
const NIGHT_TO = 6 * 60;
export const autoNight = (d = new Date()) => {
  const m = d.getHours() * 60 + d.getMinutes();
  return m >= NIGHT_FROM || m < NIGHT_TO;
};
export const isNightNow = (mode) => (mode === "noite" ? true : mode === "dia" ? false : autoNight());
