import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Bot, Camera, ImagePlus, Search, Sparkles } from "lucide-react";
import { PlantResult } from "../components/PlantResult";
import { AddPlantSetup } from "../components/AddPlantSetup";
import { starterPlants } from "../data/plants";
import { createCareProfile, findPlantPhoto, searchPlants, userDataApi } from "../services/plantliveApi";
import { prepareImage, toUploadFile } from "../utils/image";
import { capturePhoto } from "../utils/nativeCamera";
import { requestPhotoConsent } from "../utils/photoConsent";
import { saveDraft } from "../utils/photoDraft";

export function HomePage({ addPlant, notify, authenticated }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState("");
  const [heroPhoto, setHeroPhoto] = useState("");
  const [pendingPlant, setPendingPlant] = useState(null);

  useEffect(() => {
    findPlantPhoto("Monstera deliciosa").then(setHeroPhoto).catch(() => {});
  }, []);

  const startWithPhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await prepareImage(file, { max: 1024, quality: .76 });
      saveDraft({ photos: [dataUrl] });
      navigate("/diagnostico");
    } catch (error) { notify(error.message); }
  };
  const search = async (event) => {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true); setResults([]);
    try { setResults(await searchPlants(query)); }
    catch (error) { notify(error.message || "No se pudo completar la búsqueda. Inténtalo de nuevo."); }
    finally { setLoading(false); }
  };
  const add = async (plant) => {
    if (!authenticated) {
      notify("Inicia sesión para guardar plantas en tu jardín.");
      navigate("/acceso", { state: { from: "/" } });
      return;
    }
    setPendingPlant(plant);
  };
  const confirmAdd = async (setup) => {
    const plant = pendingPlant;
    setAddingId(plant.id);
    try {
      const photos = await Promise.all([setup.plantPhoto, setup.substratePhoto].map((photo) => photo ? prepareImage(photo.file) : null));
      let photoFailed = false;
      const consent = photos.some(Boolean) && await requestPhotoConsent();
      const [plantUpload, substrateUpload] = await Promise.all(photos.map((photo, index) =>
        photo ? userDataApi.uploadPhoto(toUploadFile(photo.blob, index ? "sustrato.jpg" : "planta.jpg")).catch(() => { photoFailed = true; return null; }) : null));
      const analysisPhotos = consent ? photos.filter(Boolean).map((photo) => photo.dataUrl) : undefined;
      const context = { tamanoMaceta: setup.potSize, sustratoActual: setup.currentSubstrate, observacion: !consent ? undefined : `${photos.map((photo, index) => photo ? ["Una foto muestra la planta completa y su maceta.", "Una foto muestra la superficie del sustrato."][index] : "").join(" ").trim()} Estimar con prudencia proporción de maceta, retención visible y drenaje sin afirmar lo que no sea observable.`, analysisPhotos };
      const completePlant = await createCareProfile(plant, context);
      await addPlant({ ...completePlant, potSize: setup.potSize, currentSubstrate: setup.currentSubstrate, plantPhoto: plantUpload?.url || null, substratePhoto: substrateUpload?.url || null, gallery: plantUpload ? [plantUpload.url] : [] });
      setPendingPlant(null);
      notify(photoFailed
        ? `${completePlant.nombreComun} se ha añadido, pero la foto no se ha podido guardar. Añádela más tarde desde su ficha.`
        : completePlant.careProfilePending
        ? `${completePlant.nombreComun} se ha añadido con una ficha inicial.`
        : `${completePlant.nombreComun} se ha añadido a tu jardín.`);
      navigate("/plantas");
    } catch (error) { notify(error.message); }
    finally { setAddingId(""); }
  };
  const selectStarter = async (plant) => {
    setLoading(true);
    const imagen = await findPlantPhoto(plant.nombreCientifico).catch(() => null);
    setResults([{ ...plant, imagen }]);
    setLoading(false);
  };
  const addWish = async (plant) => {
    if (!authenticated) { notify("Inicia sesión para guardar tu lista de deseos."); navigate("/acceso", { state: { from: "/" } }); return; }
    setAddingId(plant.id);
    try { await addPlant({ ...plant, collectionStatus: "wishlist" }); notify(`${plant.nombreComun} se ha guardado en tu lista de deseos.`); navigate("/plantas"); }
    catch (error) { notify(error.message); }
    finally { setAddingId(""); }
  };

  return <><section className="hero"><div><span className="eyebrow"><Sparkles size={14} /> TU JARDÍN, MEJOR CUIDADO QUE NUNCA</span><h1>Conoce lo que tu planta <em>necesita.</em></h1><p>Hazle una foto y mira qué le puede estar pasando. Puedes probarlo sin crear una cuenta.</p><div className="hero-photo-actions"><button type="button" className="primary big" onClick={() => capturePhoto(startWithPhoto, notify)}><Camera size={20} /> Hacer foto a mi planta</button><label className="hero-gallery"><ImagePlus size={18} /> Elegir de la galería<input type="file" accept="image/*" onChange={startWithPhoto} /></label></div><a href="#buscar" className="hero-search-link">O búscala por su nombre <ArrowRight size={16} /></a></div><div className={`hero-art ${heroPhoto ? "" : "photo-loading"}`}>{heroPhoto ? <img src={heroPhoto} alt="Monstera deliciosa" width="500" height="500" fetchPriority="high" decoding="async" /> : <span>Cargando fotografía verificada…</span>}<div className="float-card"><span className="float-icon"><Bot size={18} /></span><div><b>Próximo riego</b><small>Monstera · mañana</small></div></div></div></section>
    <section id="buscar" className="section search-section"><div className="section-head"><h2>¿Ya sabes cómo se llama?</h2><p>Búscala y prepararemos su ficha de cuidados.</p></div>
      <form className={`ai-search ${loading ? "is-loading" : ""}`} onSubmit={search}><span><Search size={23} /></span><input aria-label="Nombre de la planta" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ej. calatea orbifolia, olivo, planta del dinero…" /><button className="primary" disabled={loading}>{loading ? <><span className="spinner" /> Buscando…</> : <><Search size={17} /> Buscar</>}</button></form>
      {!results.length && <div className="quick-plants">{starterPlants.map((plant) => <button key={plant.id} onClick={() => selectStarter(plant)}>🌿 {plant.nombreComun}</button>)}</div>}
      {!!results.length && <><div className="results-summary"><b>{results.length} especies encontradas</b><span>Resultados taxonómicos directos; la IA solo prepara la ficha que elijas.</span></div><div className="plant-results-grid">{results.map((plant) => <PlantResult key={plant.id} plant={plant} onAdd={add} onWish={addWish} adding={addingId === plant.id} />)}</div></>}
    </section>
    <section className="section home-help" aria-labelledby="plant-help-title">
      <h2 id="plant-help-title">¿Qué le ves a tu planta?</h2>
      <nav className="home-problems" aria-labelledby="plant-help-title">
        <Link to="/blog/hojas-amarillas-plantas"><span aria-hidden="true">🍂</span> Hojas amarillas</Link>
        <Link to="/blog/exceso-riego-plantas"><span aria-hidden="true">💧</span> Exceso de riego</Link>
        <Link to="/blog/puntas-marrones-hojas"><span aria-hidden="true">🍁</span> Puntas marrones</Link>
        <Link to="/blog/cochinilla-plantas"><span aria-hidden="true">🐛</span> Cochinilla</Link>
      </nav>
      <p className="home-more"><Link to="/blog">Todas las guías <ArrowRight size={16} /></Link><Link to="/plantas-guia">Fichas por planta <ArrowRight size={16} /></Link><Link to="/que-planta-me-conviene">¿Qué planta me conviene? <ArrowRight size={16} /></Link><Link to="/plantas-toxicas-gatos-perros">¿Es tóxica para mi mascota? <ArrowRight size={16} /></Link></p>
    </section>
    <AddPlantSetup plant={pendingPlant} onCancel={() => setPendingPlant(null)} onConfirm={confirmAdd} notify={notify} loading={Boolean(addingId)} /></>;
}
