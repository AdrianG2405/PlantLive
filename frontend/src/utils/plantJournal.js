// Diario de fotos de una planta. «gallery» sigue siendo la lista de siempre (la usan las portadas
// y la app de Android ya instalada); la fecha y la nota de cada foto van aparte, en «photoLog».
export const MAX_PHOTOS = 12;

export const journalPhotos = ({ gallery = [], photoLog = {} }) =>
  (gallery || []).map((url, index) => ({ url, number: index + 1, date: photoLog?.[url]?.date || "", note: photoLog?.[url]?.note || "" }));

export const withPhoto = (plant, url, date) => ({
  gallery: [...(plant.gallery || []), url],
  photoLog: { ...plant.photoLog, [url]: { date, note: "" } },
  plantPhoto: plant.plantPhoto || url,
});

export const withoutPhoto = (plant, url) => {
  const gallery = (plant.gallery || []).filter((item) => item !== url);
  const { [url]: _removed, ...photoLog } = plant.photoLog || {};
  return { gallery, photoLog, ...(url === plant.plantPhoto ? { plantPhoto: gallery.at(-1) || null, profilePhotoPosition: { x: 50, y: 50 }, profilePhotoZoom: 1 } : {}) };
};

export const withNote = (plant, url, note) => ({ photoLog: { ...plant.photoLog, [url]: { ...plant.photoLog?.[url], note } } });

export const daysBetween = (from, to) => Math.round((new Date(`${to}T12:00`) - new Date(`${from}T12:00`)) / 86400000);
