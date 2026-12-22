import { addDaysIso, isoDate } from "./dates.js";

// Un único aviso por día a la hora elegida, en lugar de uno por planta. Lo atrasado
// se agrupa en el próximo aviso: antes saltaba cada vez que se abría la app.
export function buildDailyReminders(items, { hour = 9, minute = 0, now = new Date() } = {}) {
  const at = (date) => new Date(`${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`);
  const today = isoDate(now);
  const nextSlot = at(today) > now ? today : addDaysIso(today, 1);
  const days = new Map();
  items.filter((item) => item.date).forEach((item) => {
    const date = item.date < nextSlot ? nextSlot : item.date;
    days.set(date, [...(days.get(date) || []), item.text]);
  });
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(0, 40).map(([date, texts]) => ({
    at: at(date),
    title: texts.length === 1 ? "🌿 Un cuidado pendiente" : `🌿 ${texts.length} cuidados pendientes`,
    body: texts.length > 3 ? `${texts.slice(0, 3).join(" · ")} y ${texts.length - 3} más` : texts.join(" · "),
  }));
}
