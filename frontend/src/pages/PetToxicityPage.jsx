import { ArrowRight, PawPrint, Search, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Sources } from "../components/ArticleBlocks";
import { aspcaUrl, petToxicity, searchToxicPlants, toxicLevels } from "../data/petToxicity";

export function PetToxicityPage() {
  const [query, setQuery] = useState("");
  const visible = searchToxicPlants(query);
  return <article className="section blog-article toxic-page">
    <span className="kicker">PLANTAS Y MASCOTAS</span>
    <h1>{petToxicity.heading}</h1>
    <p className="blog-lead">{petToxicity.lead}</p>
    <label className="guide-search"><Search size={19} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Nombre de la planta" placeholder="Poto, monstera, flor de Pascua…" /></label>
    <p className="toxic-count" role="status">{query.trim() ? `${visible.length} ${visible.length === 1 ? "resultado" : "resultados"}` : ""}</p>
    {!visible.length && <div className="guide-empty">No tenemos esa planta en la lista. Eso no quiere decir que sea segura: pregunta a tu veterinario. <Link to="/diagnostico">Identificarla con una foto</Link></div>}
    {query.trim() !== "" && <PlantLevels plants={visible} />}
    <section className="toxic-emergency"><ShieldAlert size={28} aria-hidden="true" /><div><h2>{petToxicity.emergency.title}</h2><ol>{petToxicity.emergency.steps.map((step) => <li key={step}>{step}</li>)}</ol><p><b>{petToxicity.emergency.note}</b></p></div></section>
    {query.trim() === "" && <PlantLevels plants={visible} />}
    <section className="guide-faq"><h2>Preguntas frecuentes</h2>{petToxicity.faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</section>
    <Sources sources={petToxicity.sources} />
    <aside className="blog-cta"><h2>¿No sabes qué planta tienes?</h2><p>Hazle una foto y PlantLive te dirá cuál puede ser. Gratis y sin crear una cuenta.</p><Link className="primary" to="/diagnostico">Identificar mi planta <ArrowRight size={17} /></Link></aside>
  </article>;
}

function PlantLevels({ plants }) {
  return toxicLevels.map((level) => {
    const items = plants.filter((item) => item.level === level.id);
    return items.length > 0 && <section className={`toxic-group ${level.id}`} key={level.id}><h2>{level.title}</h2><ul>{items.map((item) => <li key={item.slug}>
      <div><h3>{item.name}</h3><i>{item.scientific}</i></div><span className="toxic-badge"><PawPrint size={14} aria-hidden="true" /> {level.label}</span>
      {item.note && <p>{item.note}</p>}
      <p className="toxic-links">{item.guide && <Link to={`/plantas-guia/${item.guide}`}>Ver cuidados</Link>}<a href={aspcaUrl(item.slug)} target="_blank" rel="noreferrer">Fuente: ASPCA<span className="sr-only"> sobre {item.name}, en inglés</span></a></p>
    </li>)}</ul></section>;
  });
}
