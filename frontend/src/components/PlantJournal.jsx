import { Camera, ImagePlus, Leaf, RefreshCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { userDataApi } from "../services/plantliveApi";
import { isoDate } from "../utils/dates";
import { prepareImage, toUploadFile } from "../utils/image";
import { capturePhoto } from "../utils/nativeCamera";
import { MAX_PHOTOS, daysBetween, journalPhotos, withNote, withoutPhoto, withPhoto } from "../utils/plantJournal";

const longDate = (date) => new Date(`${date}T12:00`).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
const caption = (photo) => photo.date ? longDate(photo.date) : `Foto ${photo.number}`;

export function PlantJournal({ plant, change, onChooseProfile, notify }) {
  const latest = useRef(plant);
  latest.current = plant;
  const [uploading, setUploading] = useState(false);
  // Si no se puede guardar, la foto se queda aquí para reintentarlo sin repetirla.
  const [unsaved, setUnsaved] = useState(null);
  useEffect(() => () => { if (unsaved) URL.revokeObjectURL(unsaved.preview); }, [unsaved]);
  const [showAll, setShowAll] = useState(false);
  const photos = journalPhotos(plant);
  const recent = [...photos].reverse().slice(0, showAll ? undefined : 2);
  const full = photos.length >= MAX_PHOTOS;
  const first = photos[0];
  const last = photos.at(-1);
  const cover = plant.plantPhoto || plant.gallery?.[0] || plant.imagen;
  const position = plant.profilePhotoPosition || { x: 50, y: 50 };
  const elapsed = last?.date ? daysBetween(last.date, isoDate()) : 0;

  const upload = async (blob, date) => {
    setUploading(true);
    try {
      const { url } = await userDataApi.uploadPhoto(toUploadFile(blob, "seguimiento.jpg"));
      change(withPhoto(latest.current, url, date));
      setUnsaved(null);
      notify?.("Foto guardada en el seguimiento.");
    } catch (error) {
      const message = error.status === 502 ? "El almacén de fotos no responde ahora mismo. Prueba otra vez más tarde." : error.message;
      setUnsaved((current) => current?.blob === blob ? { ...current, message } : { blob, date, preview: URL.createObjectURL(blob), message });
    } finally { setUploading(false); }
  };
  const addPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || uploading) return;
    try {
      const { blob } = await prepareImage(file, { max: 900 });
      await upload(blob, isoDate());
    } catch (error) { notify?.(error.message); }
  };
  const remove = async (url) => {
    if (!window.confirm("¿Eliminar esta foto del seguimiento?")) return;
    change(withoutPhoto(latest.current, url));
    if (!url.startsWith("data:")) await userDataApi.removePhoto(url).catch(() => {});
  };

  return <section className="plant-gallery journal">
    <div className="journal-head">
      <div className="profile-photo-ring">{cover ? <img draggable="false" style={{ objectPosition: `${position.x}% ${position.y}%`, transform: `scale(${plant.profilePhotoZoom || 1})`, transformOrigin: `${position.x}% ${position.y}%` }} src={cover} alt={`Foto de perfil de ${plant.nickname || plant.nombreComun}`} /> : <Leaf size={38} />}</div>
      <div><h3>Seguimiento con fotos</h3><p>{elapsed >= 30 ? `Han pasado ${elapsed} días desde la última foto. ¿Le haces otra?` : "Hazle una foto cada pocas semanas y verás cómo cambia."}</p></div>
    </div>
    {full
      ? <p className="journal-full">Has llegado a {MAX_PHOTOS} fotos. Elimina alguna para añadir otra.</p>
      : <div className="plant-gallery-actions journal-actions"><button type="button" disabled={uploading} onClick={() => capturePhoto(addPhoto, notify)}><Camera size={18} /> Hacer foto</button><label className={uploading ? "disabled" : ""}><ImagePlus size={18} /> Galería<input disabled={uploading} type="file" accept="image/*" onChange={addPhoto} /></label></div>}
    {uploading && <div className="route-loading gallery-loading" role="status"><span className="spinner dark-spinner" /> Guardando la foto…</div>}
    {unsaved && !uploading && <div className="journal-unsaved" role="alert"><img src={unsaved.preview} alt="Foto sin guardar" /><div><b>La foto no se ha guardado</b><p>{unsaved.message}</p><div className="journal-photo-actions"><button type="button" onClick={() => upload(unsaved.blob, unsaved.date)}><RefreshCw size={16} /> Reintentar</button><button type="button" onClick={() => setUnsaved(null)}>Descartar</button></div></div></div>}
    {photos.length > 1 && <div className="journal-compare"><h4>Antes y ahora</h4><div>{[["Antes", first], ["Ahora", last]].map(([label, photo]) => <figure key={label}><img src={photo.url} alt={`${label}: ${caption(photo)}`} /><figcaption><b>{label}</b> {caption(photo)}</figcaption></figure>)}</div>{first.date && last.date && daysBetween(first.date, last.date) > 0 && <p>{daysBetween(first.date, last.date) === 1 ? "Ha pasado 1 día" : `Han pasado ${daysBetween(first.date, last.date)} días`} entre las dos fotos.</p>}</div>}
    {photos.length > 0 && <ol className="journal-list">{recent.map((photo) => <li key={photo.url}>
      <img src={photo.url} alt={`${plant.nickname || plant.nombreComun}, ${caption(photo)}`} loading="lazy" />
      <div><b>{caption(photo)}{photo.url === plant.plantPhoto && <span>Perfil</span>}</b>
        <input value={photo.note} maxLength={200} onChange={(event) => change(withNote(latest.current, photo.url, event.target.value))} aria-label={`Nota de ${caption(photo)}`} placeholder="Añade una nota" />
        <div className="journal-photo-actions"><button type="button" onClick={() => onChooseProfile(photo.url)}>Usar de perfil</button><button type="button" className="journal-remove" onClick={() => remove(photo.url)}><X size={15} /> Eliminar</button></div></div>
    </li>)}</ol>}
    {photos.length > 2 && <button type="button" className="journal-more" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? "Ver menos" : `Ver las ${photos.length} fotos`}</button>}
  </section>;
}
