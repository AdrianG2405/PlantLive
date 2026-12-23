import { ArrowRight, PawPrint, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Sources } from "../components/ArticleBlocks";
import { finderQuestions, finderShareText, findPlants, plantFinder } from "../data/plantFinder";
import { trackEvent } from "../utils/analytics";
import { shareText } from "../utils/share";

export function PlantFinderPage({ notify }) {
  const [answers, setAnswers] = useState({});
  const result = useRef(null);
  const complete = finderQuestions.every((question) => answers[question.id]);
  const plants = complete ? findPlants(answers) : [];
  useEffect(() => {
    if (!complete) return;
    trackEvent("plant_finder_completed");
    result.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [complete]);
  const share = async () => {
    try {
      const outcome = await shareText(finderShareText(plants));
      if (outcome === "cancelled") return;
      trackEvent("plant_finder_shared", { method: outcome });
      if (outcome === "copied") notify("Lista copiada. Pégala en WhatsApp o donde quieras.");
    } catch { notify("No se ha podido compartir. Inténtalo otra vez."); }
  };
  return <article className="section blog-article finder-page">
    <span className="kicker">ELIGE TU PLANTA</span>
    <h1>{plantFinder.heading}</h1>
    <p className="blog-lead">{plantFinder.lead}</p>
    {finderQuestions.map((question, index) => <fieldset className="finder-question" key={question.id}>
      <legend><span aria-hidden="true">{index + 1}</span> {question.title}</legend>
      <div>{question.options.map((option) => <label key={option.value}><input type="radio" name={question.id} value={option.value} checked={answers[question.id] === option.value} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option.value }))} /><b>{option.label}</b><small>{option.hint}</small></label>)}</div>
    </fieldset>)}
    <section className="toxic-group finder-result" ref={result} aria-live="polite">{complete ? <>
      <h2>{plants.length === 1 ? "Esta te conviene" : "Estas te convienen"}</h2>
      <ul>{plants.map((plant) => <li className={plant.petSafe ? "segura" : "toxica"} key={plant.slug}>
        <div><h3>{plant.name}</h3><i>{plant.scientific}</i></div><span className="toxic-badge"><PawPrint size={14} aria-hidden="true" /> {plant.petSafe ? "No tóxica" : "Tóxica"}</span>
        <p>{plant.why}</p>{answers.pets === "si" && plant.note && <p>{plant.note}</p>}
        {plant.guide && <p className="toxic-links"><Link to={`/plantas-guia/${plant.guide}`}>Ver cómo se cuida</Link></p>}
      </li>)}</ul>
      <button type="button" className="followup-button share-button" onClick={share}><Share2 size={17} /> Compartir mi lista</button>
      <p className="finder-note">La etiqueta indica si es tóxica para gatos y perros. <Link to="/plantas-toxicas-gatos-perros">Ver todas las plantas</Link></p>
    </> : <p className="finder-note">Responde a las tres preguntas para ver tus plantas.</p>}</section>
    <section className="guide-faq"><h2>Preguntas frecuentes</h2>{plantFinder.faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</section>
    <Sources sources={plantFinder.sources} />
    <aside className="blog-cta"><h2>¿Ya tienes tu planta?</h2><p>Añádela a PlantLive y te recordaremos cuándo revisar el riego.</p><Link className="primary" to="/#buscar">Buscar mi planta <ArrowRight size={17} /></Link></aside>
  </article>;
}
