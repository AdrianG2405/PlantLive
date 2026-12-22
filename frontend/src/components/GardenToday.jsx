import { useMemo, useState } from "react";
import { Award, CheckCheck, Droplets, Flame, Leaf, Sprout, Trophy } from "lucide-react";
import { addDaysIso, isoDate } from "../utils/dates";

const isActive = (plant) => !plant.collectionStatus || plant.collectionStatus === "active";

const mondayOf = (value) => {
  const day = (new Date(`${value}T12:00:00`).getDay() + 6) % 7;
  return addDaysIso(value, -day);
};

// La racha es semanal a propósito: una diaria animaría a regar de más.
function weeklyStreak(dates, today) {
  const weeks = new Set(dates.map(mondayOf));
  let cursor = mondayOf(today);
  if (!weeks.has(cursor)) cursor = addDaysIso(cursor, -7);
  let streak = 0;
  while (weeks.has(cursor)) { streak += 1; cursor = addDaysIso(cursor, -7); }
  return streak;
}

export function GardenToday({ plants, waterPlants, notify }) {
  const [saving, setSaving] = useState(false);
  const today = isoDate();
  const stats = useMemo(() => {
    const active = plants.filter(isActive);
    const waterings = active.flatMap((plant) => plant.completedWaterings || []);
    const due = active.filter((plant) => plant.nextWater && plant.nextWater <= today);
    const done = active.filter((plant) => (plant.completedWaterings || []).includes(today) && !due.includes(plant)).length;
    return { active, due, done, waterings: waterings.length, streak: weeklyStreak(waterings, today) };
  }, [plants, today]);
  if (!stats.active.length) return null;

  const total = stats.due.length + stats.done;
  const progress = total ? Math.round((stats.done / total) * 100) : 100;
  const badges = [
    { icon: Sprout, label: "Primera planta", done: stats.active.length >= 1 },
    { icon: Droplets, label: "10 riegos", done: stats.waterings >= 10 },
    { icon: Leaf, label: "5 plantas", done: stats.active.length >= 5 },
    { icon: Flame, label: "4 semanas seguidas", done: stats.streak >= 4 },
    { icon: Trophy, label: "50 riegos", done: stats.waterings >= 50 },
  ];
  const waterAll = async () => {
    const names = stats.due.map((plant) => plant.nickname || plant.nombreComun).join(", ");
    if (!window.confirm(`¿Has comprobado el sustrato y regado estas plantas?\n\n${names}`)) return;
    setSaving(true);
    try {
      await waterPlants(stats.due.map((plant) => plant.instanceId));
      notify(stats.due.length === 1 ? "Riego registrado." : `${stats.due.length} riegos registrados.`);
    } catch { /* usePlants ya muestra el error. */ }
    finally { setSaving(false); }
  };

  return <section className="garden-today" aria-label="Resumen de hoy">
    <div className="today-ring" style={{ "--progress": `${progress * 3.6}deg` }} role="img" aria-label={`${progress} % de los riegos de hoy completados`}><span><b>{progress}%</b><small>hoy</small></span></div>
    <div className="today-copy">
      <span className="kicker">HOY EN TU JARDÍN</span>
      <h2>{stats.due.length ? `${stats.due.length} ${stats.due.length === 1 ? "planta espera" : "plantas esperan"} revisión` : "Todo al día"}</h2>
      <p>{stats.streak > 0 ? <><Flame size={16} /> {stats.streak} {stats.streak === 1 ? "semana" : "semanas seguidas"} registrando cuidados</> : "Registra un riego para empezar tu racha semanal."}</p>
      {!!stats.due.length && <button type="button" className="primary" onClick={waterAll} disabled={saving}><CheckCheck size={18} /> {saving ? "Guardando…" : stats.due.length === 1 ? "Ya la he regado" : "He regado todas"}</button>}
    </div>
    <ul className="today-badges" aria-label="Logros"><li className="badges-title"><Award size={15} /> Logros {badges.filter((badge) => badge.done).length}/{badges.length}</li>{badges.map(({ icon: Icon, label, done }) => <li key={label} className={done ? "earned" : ""}><Icon size={16} /><span>{label}</span>{!done && <span className="sr-only"> (pendiente)</span>}</li>)}</ul>
  </section>;
}
