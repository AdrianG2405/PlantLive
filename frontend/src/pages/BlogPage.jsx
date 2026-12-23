import { ArrowRight, BookOpen, CheckCircle2, Leaf } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { articleDetails } from "../data/articleDetails";
import { articleBySlug, articleDate, blogArticles, relatedArticles } from "../data/blogArticles";
import { plantGuideBySlug } from "../data/plantGuides";

export function BlogPage() {
  return <section className="section blog-index"><span className="kicker">BLOG PLANTLIVE</span><h1>Guías prácticas para cuidar mejor tus plantas</h1><p className="blog-index-lead">Respuestas claras sobre riego, luz, macetas, sustratos, plagas y propagación. Empieza por la guía general o busca el problema que quieres resolver.</p><div className="blog-grid">{blogArticles.map((article, index) => <Link className={`blog-card ${index === 0 ? "featured" : ""}`} to={`/blog/${article.slug}`} key={article.slug}><span><Leaf size={28} /></span><div><small>{article.category}</small><h2>{article.title}</h2><p>{article.description}</p><b>Leer la guía <ArrowRight size={16} /></b></div></Link>)}</div></section>;
}

export function BlogArticlePage() {
  const { slug } = useParams();
  const summary = articleBySlug[slug];
  if (!summary) return <Navigate to="/blog" replace />;
  const article = { ...summary, ...articleDetails[slug] };
  return <article className="section blog-article">
    <Link className="blog-back" to="/blog">← Todas las guías</Link>
    <span className="kicker">{article.category}</span>
    <h1>{article.title}</h1>
    {article.updated && <p className="blog-byline">Por PlantLive · Actualizado el <time dateTime={article.updated}>{articleDate(article.updated)}</time></p>}
    <p className="blog-lead">{article.intro}</p>
    {article.answer ? <section className="blog-answer"><h2>Respuesta rápida</h2><p>{article.answer}</p></section> : <BookOpen size={40} />}
    {article.table && <section className="blog-table"><h2>{article.table.title}</h2><table>
      <thead><tr>{article.table.headers.map((header) => <th scope="col" key={header}>{header}</th>)}</tr></thead>
      <tbody>{article.table.rows.map((row) => <tr key={row[0]}>{row.map((cell, index) => <td data-label={article.table.headers[index]} key={article.table.headers[index]}>{cell}</td>)}</tr>)}</tbody>
    </table></section>}
    {article.sections.map(([title, ...paragraphs], index) => <section className="blog-content-section" key={title}><span>{String(index + 1).padStart(2, "0")}</span><div><h2>{title}</h2>{paragraphs.map((text) => <p key={text}>{text}</p>)}</div></section>)}
    <aside className="blog-tip-box"><h2>Resumen práctico</h2>{article.tips.map((tip) => <p key={tip}><CheckCircle2 size={17} /> {tip}</p>)}</aside>
    <div className="blog-cta"><h2>{article.answer ? "¿No tienes claro qué le pasa?" : "Adapta estos consejos a tu planta"}</h2><p>{article.answer ? "Hazle una foto y PlantLive te dirá qué puede ser. Puedes probarlo gratis y sin crear una cuenta." : "Guarda sus condiciones reales y utiliza PlantLive para llevar un seguimiento en lugar de aplicar una rutina genérica."}</p><Link className="primary" to={article.ctaTo}>{article.cta} <ArrowRight size={17} /></Link></div>
    {article.faqs && <section className="guide-faq"><h2>Preguntas frecuentes</h2>{article.faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</section>}
    {article.guides && <p className="blog-guides">Cuidados por planta: {article.guides.map((guide, index) => <span key={guide}>{index > 0 && " · "}<Link to={`/plantas-guia/${guide}`}>{plantGuideBySlug[guide].commonName}</Link></span>)}</p>}
    {article.sources && <section className="blog-sources"><h2>Fuentes consultadas</h2><ul>{article.sources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{label}</a> (en inglés)</li>)}</ul></section>}
    <section className="related-articles"><h2>También puede ayudarte</h2><div>{relatedArticles(summary, article.related).map((item) => <Link to={`/blog/${item.slug}`} key={item.slug}><small>{item.category}</small><b>{item.title}</b><ArrowRight size={16} /></Link>)}</div></section>
  </article>;
}

export const VacationBlogPage = BlogArticlePage;
