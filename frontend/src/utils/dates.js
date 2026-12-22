// Fechas en hora local. toISOString() usa UTC y en España devolvía "ayer"
// entre medianoche y las 2 de la madrugada.
export const isoDate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const addDaysIso = (value, days) => {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + Number(days));
  return isoDate(date);
};
