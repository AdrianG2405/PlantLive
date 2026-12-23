import { ArrowRight, BookOpen, CheckCircle2, Leaf } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Byline, DataTable, QuickAnswer, Sections, Sources } from "../components/ArticleBlocks";
import { articleDetails } from "../data/articleDetails";
import { articleBySlug, blogArticles, relatedArticles } from "../data/blogArticles";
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
    <Byline updated={article.updated} />
    <p className="blog-lead">{article.intro}</p>
    {article.answer ? <QuickAnswer answer={article.answer} /> : <BookOpen size={40} />}
    <DataTable table={article.table} />
    <Sections sections={article.sections} />
    <aside className="blog-tip-box"><h2>Resumen práctico</h2>{article.tips.map((tip) => <p key={tip}><CheckCircle2 size={17} /> {tip}</p>)}</aside>
    <div className="blog-cta"><h2>{article.answer && article.ctaTo === "/diagnostico" ? "¿No tienes claro qué le pasa?" : "Adapta estos consejos a tu planta"}</h2><p>{article.answer && article.ctaTo === "/diagnostico" ? "Hazle una foto y PlantLive te dirá qué puede ser. Puedes probarlo gratis y sin crear una cuenta." : "Guarda sus condiciones reales y utiliza PlantLive para llevar un seguimiento en lugar de aplicar una rutina genérica."}</p><Link className="primary" to={article.ctaTo}>{article.cta} <ArrowRight size={17} /></Link></div>
    {article.faqs && <section className="guide-faq"><h2>Preguntas frecuentes</h2>{article.faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</section>}
    {article.guides && <p className="blog-guides">Cuidados por planta: {article.guides.map((guide, index) => <span key={guide}>{index > 0 && " · "}<Link to={`/plantas-guia/${guide}`}>{plantGuideBySlug[guide].commonName}</Link></span>)}</p>}
    <Sources sources={article.sources} />
    <section className="related-articles"><h2>También puede ayudarte</h2><div>{relatedArticles(summary, article.related).map((item) => <Link to={`/blog/${item.slug}`} key={item.slug}><small>{item.category}</small><b>{item.title}</b><ArrowRight size={16} /></Link>)}</div></section>
  </article>;
}

export const VacationBlogPage = BlogArticlePage;
