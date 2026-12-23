import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CalendarPlus, Camera, CheckCircle2, Eye, ImagePlus, Leaf, Plus, ScanSearch, Share2, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp, UserPlus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { DataTable, Sections } from "../components/ArticleBlocks";
import { diagnosisInfo } from "../data/diagnosisInfo";
import { createCareProfile, diagnosePlant, diagnosePlantAsGuest, findPlantPhoto, userDataApi } from "../services/plantliveApi";
import { trackEvent } from "../utils/analytics";
import { capturePhoto } from "../utils/nativeCamera";
import { addDaysIso, isoDate } from "../utils/dates";
import { prepareImage } from "../utils/image";
import { clearDraft, readDraft, saveDraft } from "../utils/photoDraft";
import { diagnosisShareText, shareText } from "../utils/share";

export function DiagnosisPage({ plants, addPlant, notify, authenticated }) {
  const navigate = useNavigate();
  const [draft] = useState(readDraft);
  const [photos, setPhotos] = useState(draft?.photos || []);
  const [symptoms, setSymptoms] = useState(draft?.symptoms || "");
  const [plantId, setPlantId] = useState("");
  const [diagnosis, setDiagnosis] = useState(draft?.diagnosis || "");
  const [identifiedPlant, setIdentifiedPlant] = useState(draft?.identifiedPlant || null);
  const [addingPlant, setAddingPlant] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const [failure, setFailure] = useState("");
  useEffect(() => {
    if (!loading) return undefined;
    const timer = window.setTimeout(() => setSlow(true), 12000);
    return () => { window.clearTimeout(timer); setSlow(false); };
  }, [loading]);
  const [aiConsent, setAiConsent] = useState(false);
  const loadHistory = () => userDataApi.diagnoses().then(setHistory).catch(() => {});
  useEffect(() => {
    if (authenticated) {
      userDataApi.diagnoses().then(setHistory).catch(() => {});
      userDataApi.settings().then((settings) => setAiConsent(settings.aiConsent)).catch(() => {});
    } else {
      setHistory([]);
      setAiConsent(false);
    }
  }, [authenticated]);
  useEffect(() => {
    // Un análisis hecho con cuenta ya está en el historial; el resto se conserva en el dispositivo.
    if (photos.length && !(authenticated && diagnosis)) saveDraft({ photos, symptoms, diagnosis, identifiedPlant });
    else clearDraft();
  }, [photos, symptoms, diagnosis, identifiedPlant, authenticated]);
  const panel = useRef(null);
  const result = useRef(null);
  useEffect(() => {
    if (draft) (draft.diagnosis ? result : panel).current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [draft]);
  const goToSignUp = () => navigate("/acceso", { state: { from: "/diagnostico", mode: "register" } });
  const loadPhoto = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (photos.length >= 4) { event.target.value = ""; return notify("Ya tienes 4 fotografías. Quita una para añadir otra."); }
    try {
      const { dataUrl: optimized } = await prepareImage(file, { max: 1024, quality: .76 });
      setPhotos((current) => [...current, optimized].slice(0, 4));
    }
    catch (error) { notify(error.message); }
    finally { event.target.value = ""; }
  };
  const diagnose = async () => {
    if (!photos.length) return notify("Haz o elige al menos una fotografía.");
    if (!aiConsent) return notify("Marca la casilla «Acepto el análisis externo» para continuar.");
    const previous = { diagnosis, identifiedPlant };
    setLoading(true); setFailure(""); setDiagnosis(""); setIdentifiedPlant(null); setFeedbackSent(false);
    try {
      const plant = plants.find((item) => item.instanceId === plantId);
      const data = authenticated
        ? await diagnosePlant({ imagenes: photos, sintomas: symptoms, planta: plant?.nombreCientifico })
        : await diagnosePlantAsGuest({ imagenes: photos, sintomas: symptoms, aceptaAnalisis: aiConsent });
      trackEvent("diagnosis_completed", { has_known_plant: Boolean(plant), photo_count: photos.length, guest: !authenticated });
      setDiagnosis(data.respuesta);
      if (data.identifiedPlant?.nombreCientifico) setIdentifiedPlant(data.identifiedPlant);
      if (authenticated) loadHistory();
      window.setTimeout(() => result.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (error) {
      // Un intento fallido no borra el resultado que ya se había conseguido.
      setDiagnosis(previous.diagnosis); setIdentifiedPlant(previous.identifiedPlant);
      // Sin análisis de prueba disponibles se continúa con cuenta, sin perder la foto.
      if (!authenticated && [401, 404, 429].includes(error.status)) {
        notify(`${error.status === 404 ? "Crea una cuenta gratis para analizar tu planta" : error.message}. Tu foto te espera aquí.`);
        goToSignUp();
      } else setFailure(error.message);
    }
    finally { setLoading(false); }
  };
  const changeConsent = async (accepted) => {
    if (!authenticated) return setAiConsent(accepted);
    try {
      await userDataApi.updateSettings({ aiConsent: accepted });
      setAiConsent(accepted);
      notify(accepted ? "Análisis externo activado para tu cuenta." : "Análisis externo desactivado.");
    } catch (error) { notify(error.message); }
  };
  const scheduleReview = async () => {
    const plant = plants.find((item) => item.instanceId === plantId);
    try {
      await userDataApi.addTask({
        title: `Revisar evolución${plant ? ` de ${plant.nickname}` : ""}`,
        dueDate: addDaysIso(isoDate(), 7),
        plantId: plant?.serverId || null,
        type: "follow-up",
      });
      notify("Revisión añadida al calendario dentro de 7 días.");
    } catch (error) { notify(error.message); }
  };
  const addIdentifiedPlant = async () => {
    if (!identifiedPlant?.nombreCientifico || addingPlant) return;
    setAddingPlant(true);
    try {
      const imagen = await findPlantPhoto(identifiedPlant.nombreCientifico).catch(() => null);
      const profile = await createCareProfile({
        id: `diagnosis-${Date.now()}`,
        nombreComun: identifiedPlant.nombreComun || identifiedPlant.nombreCientifico,
        nombreCientifico: identifiedPlant.nombreCientifico,
        categoria: "planta identificada",
        descripcion: "Planta identificada mediante análisis fotográfico.",
        imagen,
      });
      await addPlant(profile);
      notify(`${profile.nombreComun} se ha añadido a Mis plantas.`);
      setIdentifiedPlant(null);
    } catch (error) {
      notify(error.message);
    } finally {
      setAddingPlant(false);
    }
  };
  const rateDiagnosis = async (rating) => {
    try {
      await userDataApi.feedback({ type: "diagnosis", rating, reference: identifiedPlant?.nombreCientifico || plantId });
      setFeedbackSent(true);
      notify("Gracias. Tu valoración ayudará a revisar la calidad botánica.");
    } catch (error) { notify(error.message); }
  };
  const sections = diagnosis ? parseDiagnosis(diagnosis) : [];
  const shareDiagnosis = async () => {
    try {
      const outcome = await shareText(diagnosisShareText(sections, identifiedPlant?.nombreComun || identifiedPlant?.nombreCientifico));
      if (outcome === "cancelled") return;
      trackEvent("diagnosis_shared", { method: outcome });
      if (outcome === "copied") notify("Resultado copiado. Pégalo en WhatsApp o donde quieras.");
    } catch { notify("No se ha podido compartir. Inténtalo otra vez."); }
  };
  return <><section className="diagnosis-hero"><div><span className="kicker light">IDENTIFICA · PLAGAS · CUIDADOS</span><h1>{diagnosisInfo.heading[0]}<br /><em>{diagnosisInfo.heading[1]}</em></h1><p>{diagnosisInfo.lead}</p><div className="diagnosis-trust"><span><ShieldCheck size={16} /> Tú decides qué fotos analizar</span><span><Sparkles size={16} /> Orientación sobre plagas y cuidados</span></div></div><div className="diagnosis-hero-steps"><article><b>01</b><span>Sube una foto</span></article><article><b>02</b><span>Identifica plagas o daños</span></article><article><b>03</b><span>Recibe los siguientes pasos</span></article></div></section>
    <section className="section doctor diagnosis-doctor"><div className="doctor-copy"><span className="kicker light">ANÁLISIS VISUAL Y PLAGAS</span><h2>Una buena foto ayuda a acertar</h2><p>Puedes identificar una planta, revisar su estado y buscar indicios de cochinilla, araña roja, trips, pulgón, hongos u otros problemas.</p><ul><li>Fotografía la planta completa con buena luz</li><li>Añade primeros planos del haz y envés de las hojas</li><li>Si sospechas una plaga, muestra insectos, tallos, uniones y sustrato</li></ul></div><div className="diagnosis-panel" ref={panel}><div className="diagnosis-panel-head"><span>1</span><div><b>Añade imágenes de tu planta o de la plaga</b><small>Puedes subir hasta 4 vistas diferentes</small></div></div>
      <div className="diagnosis-photo-source">
        <label className="dropzone"><span className="upload-icon"><ImagePlus size={28} /></span><b>Elegir de la galería</b><small>Añade entre 1 y 4 fotografías</small><input type="file" accept="image/*" onChange={loadPhoto} /></label>
        <button type="button" className="camera-capture" onClick={() => capturePhoto(loadPhoto, notify)}><Camera size={20} /><span><b>Hacer foto ahora</b><small>Abre directamente la cámara trasera</small></span></button>
      </div>
      {!!photos.length && <div className="diagnosis-photos">{photos.map((item, index) => <button key={index} aria-label={`Quitar foto ${index + 1}`} onClick={() => setPhotos(photos.filter((_, photoIndex) => photoIndex !== index))}><img src={item} alt={`Vista ${index + 1}`} /><span>×</span></button>)}</div>}
      <div className="diagnosis-field-group"><div className="diagnosis-panel-head compact"><span>2</span><div><b>Cuéntanos lo que sabes</b><small>Es opcional, pero mejora el análisis</small></div></div><label><span>¿Ya está en tu jardín?</span><select value={plantId} onChange={(event) => setPlantId(event.target.value)}><option value="">No sé qué planta es — identificar con la foto</option>{plants.map((plant) => <option key={plant.instanceId} value={plant.instanceId}>{plant.nickname}</option>)}</select></label><label><span>¿Qué has observado?</span><textarea value={symptoms} onChange={(event) => setSymptoms(event.target.value)} placeholder="Ej. Tiene manchas amarillas desde hace una semana y la riego cada 4 días…" /></label></div>
      <label className="diagnosis-consent"><input type="checkbox" checked={aiConsent} onChange={(event) => changeConsent(event.target.checked)} /><span><b>Acepto el análisis externo de estas fotografías</b><small>Google Gemini y Pl@ntNet pueden procesarlas para identificar la especie y orientar el diagnóstico. PlantLive no guarda estas fotografías en su servidor.</small></span></label>
      <button className="primary diagnosis-button" onClick={diagnose} disabled={loading}>{loading ? <><span className="spinner" /> Identificando y analizando…</> : <><ScanSearch size={19} /> Identificar y analizar mi planta</>}</button>
      {!authenticated && !diagnosis && <small className="guest-note">Puedes probarlo gratis sin crear una cuenta.</small>}
      {loading && <div className="analysis-progress"><Sparkles size={18} /><div><b>PlantLive está observando la imagen</b><small>{slow ? "Hoy hay mucha demanda y tarda más de lo normal. Puede llegar a dos minutos: no cierres esta página." : "Identificando especie, síntomas y posibles cuidados…"}</small></div></div>}
      {failure && !loading && <div className="analysis-failure" role="alert"><AlertTriangle size={20} /><div><b>No hemos podido analizar tu foto</b><p>{failure}</p><p>Tu foto sigue aquí, no hace falta que la subas otra vez.</p><button type="button" onClick={diagnose}>Volver a intentarlo</button></div></div>}
      {diagnosis && <div className="diagnosis-result structured-result" ref={result}><div className="diagnosis-result-head"><span className="result-icon"><Sparkles size={19} /></span><div><b>Orientación de PlantLive</b><small>Análisis visual avanzado</small></div></div><div className="diagnosis-sections">{sections.map((section) => <article key={section.title} className={section.tone}><span>{section.icon}</span><div><h3>{section.title}</h3><p>{section.text}</p></div></article>)}</div><button type="button" className="followup-button share-button" onClick={shareDiagnosis}><Share2 size={17} /> Compartir resultado</button>{!authenticated && <div className="guest-save"><b>¿Quieres guardar tu planta?</b><p>Crea una cuenta gratis para añadirla a tu jardín y recibir recordatorios de riego. No perderás este resultado.</p><button className="primary" onClick={goToSignUp}><UserPlus size={17} /> Crear cuenta gratis</button></div>}{authenticated && <>{identifiedPlant?.nombreCientifico && <button className="primary identified-add-button" onClick={addIdentifiedPlant} disabled={addingPlant}><Plus size={17} /> {addingPlant ? "Preparando ficha…" : `Añadir ${identifiedPlant.nombreComun || "esta planta"} a Mis plantas`}</button>}<button className="followup-button" onClick={scheduleReview}><CalendarPlus size={16} /> Revisar evolución en 7 días</button>{feedbackSent ? <div className="feedback-thanks">Valoración enviada</div> : <div className="diagnosis-feedback"><span>¿Te ha resultado útil?</span><button onClick={() => rateDiagnosis(1)} aria-label="Sí, fue útil"><ThumbsUp size={15} /></button><button onClick={() => rateDiagnosis(-1)} aria-label="No fue útil"><ThumbsDown size={15} /></button></div>}</>}<small className="diagnosis-disclaimer">Orientación basada en fotografías; no sustituye una inspección profesional.</small></div>}
    </div></section>
    <section className="section diagnosis-history"><div className="section-head"><span className="kicker">TU HISTORIAL</span><h2>Consultas anteriores</h2><p>Tus diagnósticos quedan guardados de forma privada en tu cuenta.</p></div>
      {!authenticated ? <div className="empty small">Con una cuenta gratuita podrás guardar tus consultas y volver a verlas aquí.</div> : history.length ? <details className="history-archive"><summary><span><b>Ver consultas guardadas</b><small>{history.length} {history.length === 1 ? "consulta" : "consultas"} en tu historial</small></span><span className="history-archive-action">Desplegar</span></summary><div className="history-list">{history.map((item) => <details key={item.id}><summary><span><b>{item.plantName || "Planta sin identificar"}</b><small>{new Date(item.createdAt).toLocaleDateString("es-ES")} · Análisis avanzado</small></span><span>Ver diagnóstico</span></summary><p>{item.response}</p></details>)}</div></details> : <div className="empty small">Todavía no tienes consultas guardadas.</div>}
    </section>
    <section className="section blog-article diagnosis-info">
      <DataTable table={diagnosisInfo.table} />
      <Sections sections={diagnosisInfo.sections} />
      <section className="guide-faq"><h2>Preguntas frecuentes</h2>{diagnosisInfo.faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</section>
      <p className="blog-guides">Más ayuda: <Link to="/blog/que-le-pasa-a-mi-planta">Tabla de síntomas</Link> · <Link to="/blog/cuidado-plantas-interior">Cómo cuidar plantas de interior</Link> · <Link to="/plantas-guia">Fichas por planta</Link></p>
    </section></>;
}

function parseDiagnosis(text) {
  const icons = {
    "IDENTIFICACIÓN": <Leaf size={18} />, "LO QUE VEO": <Eye size={18} />,
    "CAUSA MÁS PROBABLE": <AlertTriangle size={18} />, "QUÉ HACER AHORA": <CheckCircle2 size={18} />,
    "QUÉ VIGILAR": <ScanSearch size={18} />,
  };
  const clean = text.replaceAll("**", "").trim();
  const pattern = /(IDENTIFICACIÓN|LO QUE VEO|CAUSA MÁS PROBABLE|QUÉ HACER AHORA|QUÉ VIGILAR)\s*:?\s*/gi;
  const matches = [...clean.matchAll(pattern)];
  if (!matches.length) return [{ title: "Resultado del análisis", text: clean, icon: <Sparkles size={18} />, tone: "neutral" }];
  return matches.map((match, index) => {
    const title = match[1].toUpperCase();
    return {
      title, icon: icons[title] || <Sparkles size={18} />,
      text: clean.slice(match.index + match[0].length, matches[index + 1]?.index ?? clean.length).trim(),
      tone: title.includes("CAUSA") ? "warning-tone" : title.includes("HACER") ? "action-tone" : "neutral",
    };
  }).filter((item) => item.text);
}
