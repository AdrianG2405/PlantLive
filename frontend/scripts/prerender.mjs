import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { articleDetails } from "../src/data/articleDetails.js";
import { articleBySlug, articleDate, blogArticles, relatedArticles } from "../src/data/blogArticles.js";
import { diagnosisInfo, diagnosisSchema } from "../src/data/diagnosisInfo.js";
import { aspcaUrl, petToxicity, petToxicitySchema, toxicLevels, toxicPlants } from "../src/data/petToxicity.js";
import { finderPlants, plantFinder, plantFinderSchema } from "../src/data/plantFinder.js";
import { plantGuides, relatedGuides } from "../src/data/plantGuides.js";
import { seoLandingPages } from "../src/data/seoLandingPages.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const template = await readFile(join(dist, "index.html"), "utf8");
const site = "https://www.plantlive.es";

const escapeHtml = (value = "") => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;");

const link = (href, label) => `<a href="${href}">${escapeHtml(label)}</a>`;
const shell = (content) => `<div class="app prerendered-app">
  <header class="topbar"><a class="brand" href="/">PlantLive</a><nav>${link("/plantas-guia", "Guías de plantas")} ${link("/blog", "Consejos")} ${link("/diagnostico", "Diagnosticar")}</nav></header>
  <main>${content}</main>
  <footer><b>PlantLive</b> · ${link("/aplicacion-cuidar-plantas", "App para cuidar plantas")} · ${link("/identificar-plantas-por-foto", "Identificar por foto")} · ${link("/recordatorio-riego-plantas", "Recordatorio de riego")} · ${link(petToxicity.path, "Plantas tóxicas para mascotas")} · ${link(plantFinder.path, "¿Qué planta me conviene?")}</footer>
</div>`;

const cells = (row, tag) => row.map((cell) => `<${tag}>${cell.to ? link(cell.to, cell.label) : escapeHtml(cell)}</${tag}>`).join("");
const blocks = {
  byline: ({ updated }) => updated ? `<p class="blog-byline">Por PlantLive · Actualizado el <time datetime="${updated}">${articleDate(updated)}</time></p>` : "",
  answer: ({ answer }) => answer ? `<section class="blog-answer"><h2>Respuesta rápida</h2><p>${escapeHtml(answer)}</p></section>` : "",
  table: ({ table }) => table ? `<section class="blog-table"><h2>${escapeHtml(table.title)}</h2><table><thead><tr>${cells(table.headers, "th")}</tr></thead><tbody>${table.rows.map((row) => `<tr>${cells(row, "td")}</tr>`).join("")}</tbody></table></section>` : "",
  sections: ({ sections = [] }) => sections.map(([heading, ...body]) => `<section class="blog-content-section"><div><h2>${escapeHtml(heading)}</h2>${body.map((text) => `<p>${escapeHtml(text)}</p>`).join("")}</div></section>`).join(""),
  sources: ({ sources }) => sources ? `<section class="blog-sources"><h2>Fuentes consultadas</h2><ul>${sources.map(([label, url]) => `<li>${link(url, label)} (en inglés)</li>`).join("")}</ul></section>` : "",
};
const articleDates = (item) => item.updated ? { datePublished: item.published, dateModified: item.updated } : {};

const articleMarkup = (summary) => {
  const article = { ...summary, ...articleDetails[summary.slug] };
  return shell(`<article class="section blog-article">
  ${link("/blog", "← Todas las guías")}
  <p class="kicker">${escapeHtml(article.category)}</p>
  <h1>${escapeHtml(article.title)}</h1>
  ${blocks.byline(article)}
  <p class="blog-lead">${escapeHtml(article.intro)}</p>
  ${blocks.answer(article)}
  ${blocks.table(article)}
  ${blocks.sections(article)}
  <aside class="blog-tip-box"><h2>Resumen práctico</h2>${article.tips.map((tip) => `<p>${escapeHtml(tip)}</p>`).join("")}</aside>
  <p>${link(article.ctaTo, article.cta)}</p>
  ${article.faqs ? `<section class="guide-faq"><h2>Preguntas frecuentes</h2>${article.faqs.map(([question, answer]) => `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join("")}</section>` : ""}
  ${article.guides ? `<p class="blog-guides">Cuidados por planta: ${article.guides.map((slug) => link(`/plantas-guia/${slug}`, plantGuides.find((plant) => plant.slug === slug).commonName)).join(" · ")}</p>` : ""}
  ${blocks.sources(article)}
  <section class="related-articles"><h2>También puede ayudarte</h2><div>${relatedArticles(summary, article.related).map((item) => link(`/blog/${item.slug}`, item.title)).join(" ")}</div></section>
</article>`);
};

const guideMarkup = (plant) => shell(`<article class="section plant-guide-detail">
  ${link("/plantas-guia", "← Todas las fichas")}
  <p class="kicker">GUÍA DE CUIDADOS</p>
  <h1>${escapeHtml(plant.title)}</h1>
  <p><i>${escapeHtml(plant.scientificName)}</i></p>
  ${blocks.byline(plant)}
  <p class="guide-lead">${escapeHtml(plant.summary)}</p>
  ${blocks.answer(plant)}
  <section class="guide-care-grid">${Object.entries(plant.care).map(([heading, body]) => `<article><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(body)}</p></article>`).join("")}</section>
  ${blocks.table(plant)}
  ${blocks.sections(plant)}
  <section class="guide-problems"><div><h2>Problemas frecuentes</h2>${plant.problems.map((problem) => `<p>${escapeHtml(problem)}</p>`).join("")}</div></section>
  <section class="guide-faq"><h2>Preguntas frecuentes sobre ${escapeHtml(plant.commonName)}</h2>${plant.faqs.map(([question, answer]) => `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join("")}</section>
  ${plant.articles ? `<p class="blog-guides">Más ayuda: ${plant.articles.map((slug) => link(`/blog/${slug}`, articleBySlug[slug].title)).join(" · ")}</p>` : ""}
  ${blocks.sources(plant)}
  <section class="related-articles"><h2>Otras plantas de interior</h2><div>${relatedGuides(plant).map((item) => link(`/plantas-guia/${item.slug}`, item.commonName)).join(" ")}</div></section>
</article>`);

const landingMarkup = (page) => shell(`<article class="section blog-article seo-landing-page">
  <p class="kicker">${escapeHtml(page.kicker)}</p>
  <h1>${escapeHtml(page.title)}</h1>
  <p class="blog-lead">${escapeHtml(page.intro)}</p>
  ${page.sections.map(([heading, body]) => `<section class="blog-content-section"><div><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(body)}</p></div></section>`).join("")}
  <section class="guide-faq"><h2>Preguntas frecuentes</h2>${page.faqs.map(([question, answer]) => `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join("")}</section>
  <p>${link(page.ctaTo, page.cta)}</p>
</article>`);

const routes = [
  {
    path: "/",
    title: "PlantLive: identificar plantas y aprender a cuidarlas",
    description: "Identifica plantas, descubre qué les pasa y consulta guías sobre hojas amarillas, riego, luz, plagas y cuidados de plantas de interior.",
    body: shell(`<section class="hero"><div><p class="eyebrow">IDENTIFICAR Y CUIDAR PLANTAS</p><h1>Conoce lo que tu planta necesita</h1><p>Hazle una foto y mira qué le puede estar pasando. Puedes probarlo sin crear una cuenta.</p>${link("/diagnostico", "Hacer foto a mi planta")}</div></section><section class="section seo-discovery"><h2>Guías para cuidar tus plantas</h2><p>${link("/diagnostico", "¿Qué le pasa a mi planta?")} · ${link("/blog/que-le-pasa-a-mi-planta", "Síntomas de una planta enferma")} · ${link("/blog/hojas-amarillas-plantas", "Hojas amarillas en plantas")} · ${link("/blog/exceso-riego-plantas", "Exceso de riego")} · ${link("/blog/puntas-marrones-hojas", "Puntas marrones")} · ${link("/blog/cochinilla-plantas", "Cochinilla")} · ${link("/blog/cuidado-plantas-interior", "Cuidado de plantas de interior")} · ${link("/plantas-guia", "Guías por especie")}</p></section>`),
    schema: { "@context": "https://schema.org", "@graph": [{ "@type": "WebSite", name: "PlantLive", alternateName: "Plant Live", url: `${site}/`, inLanguage: "es" }, { "@type": "Organization", name: "PlantLive", alternateName: "Plant Live", url: `${site}/`, logo: `${site}/brand/plantlive-logo-horizontal.png` }] },
  },
  {
    path: "/blog",
    title: "Consejos y guías para cuidar plantas · PlantLive",
    description: "Respuestas sobre plantas de interior, hojas amarillas, riego, luz, plagas, sustrato, abono, trasplantes y propagación.",
    body: shell(`<section class="section blog-index"><p class="kicker">BLOG PLANTLIVE</p><h1>Guías prácticas para cuidar plantas</h1><p class="blog-index-lead">Respuestas claras para identificar problemas y cuidar mejor tus plantas.</p><div class="blog-grid">${blogArticles.map((article) => `<article class="blog-card"><div><p>${escapeHtml(article.category)}</p><h2>${link(`/blog/${article.slug}`, article.title)}</h2><p>${escapeHtml(article.description)}</p></div></article>`).join("")}</div></section>`),
  },
  {
    path: "/plantas-guia",
    title: "Plantas: fichas, nombres y cuidados por especie · PlantLive",
    description: "Busca fichas de plantas con información sobre nombres, riego, luz, sustrato, abono y problemas frecuentes.",
    body: shell(`<section class="section plant-guide-index"><p class="kicker">GUÍAS DE PLANTAS</p><h1>Cuidados de plantas por especie</h1><p>Fichas para reconocer plantas y adaptar su riego, luz y sustrato.</p><div class="plant-guide-grid">${plantGuides.map((plant) => `<article><h2>${link(`/plantas-guia/${plant.slug}`, plant.commonName)}</h2><p><i>${escapeHtml(plant.scientificName)}</i></p><p>${escapeHtml(plant.summary)}</p></article>`).join("")}</div></section>`),
  },
  {
    path: "/diagnostico",
    title: `${diagnosisInfo.title} · PlantLive`,
    description: diagnosisInfo.description,
    body: shell(`<section class="section blog-article"><p class="kicker">DIAGNÓSTICO DE PLANTAS</p><h1>${escapeHtml(diagnosisInfo.heading.join(" "))}</h1><p class="blog-lead">${escapeHtml(diagnosisInfo.lead)}</p>${blocks.table(diagnosisInfo)}${blocks.sections(diagnosisInfo)}<section class="guide-faq"><h2>Preguntas frecuentes</h2>${diagnosisInfo.faqs.map(([question, answer]) => `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join("")}</section><p class="blog-guides">Más ayuda: ${link("/blog/que-le-pasa-a-mi-planta", "Tabla de síntomas")} · ${link("/blog/cuidado-plantas-interior", "Cómo cuidar plantas de interior")} · ${link("/plantas-guia", "Fichas por planta")}</p></section>`),
    schema: { "@context": "https://schema.org", "@graph": diagnosisSchema(site) },
  },
  {
    path: petToxicity.path,
    title: `${petToxicity.title} · PlantLive`,
    description: petToxicity.description,
    body: shell(`<article class="section blog-article toxic-page"><p class="kicker">PLANTAS Y MASCOTAS</p><h1>${escapeHtml(petToxicity.heading)}</h1><p class="blog-lead">${escapeHtml(petToxicity.lead)}</p><section class="toxic-emergency"><div><h2>${escapeHtml(petToxicity.emergency.title)}</h2><ol>${petToxicity.emergency.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol><p><b>${escapeHtml(petToxicity.emergency.note)}</b></p></div></section>${toxicLevels.map((level) => `<section class="toxic-group ${level.id}"><h2>${level.title}</h2><ul>${toxicPlants.filter((item) => item.level === level.id).map((item) => `<li><div><h3>${escapeHtml(item.name)}</h3><i>${escapeHtml(item.scientific)}</i></div><span class="toxic-badge">${level.label}</span>${item.note ? `<p>${escapeHtml(item.note)}</p>` : ""}<p class="toxic-links">${item.guide ? link(`/plantas-guia/${item.guide}`, "Ver cuidados") : ""} ${link(aspcaUrl(item.slug), "Fuente: ASPCA")}</p></li>`).join("")}</ul></section>`).join("")}<section class="guide-faq"><h2>Preguntas frecuentes</h2>${petToxicity.faqs.map(([question, answer]) => `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join("")}</section>${blocks.sources(petToxicity)}<p>${link("/diagnostico", "Identificar mi planta con una foto")}</p></article>`),
    schema: { "@context": "https://schema.org", "@graph": petToxicitySchema() },
  },
  {
    path: plantFinder.path,
    title: `${plantFinder.title} · PlantLive`,
    description: plantFinder.description,
    body: shell(`<article class="section blog-article finder-page"><p class="kicker">ELIGE TU PLANTA</p><h1>${escapeHtml(plantFinder.heading)}</h1><p class="blog-lead">${escapeHtml(plantFinder.lead)}</p>${[["poca", "Plantas para sitios con poca luz"], ["media", "Plantas para sitios luminosos sin sol directo"], ["sol", "Plantas para sitios con sol"]].map(([light, heading]) => `<section><h2>${heading}</h2><ul>${finderPlants.filter((item) => item.light.includes(light)).map((item) => `<li><b>${item.guide ? link(`/plantas-guia/${item.guide}`, item.name) : escapeHtml(item.name)}</b> (${item.petSafe ? "no tóxica" : "tóxica"} para gatos y perros): ${escapeHtml(item.why)}</li>`).join("")}</ul></section>`).join("")}<section class="guide-faq"><h2>Preguntas frecuentes</h2>${plantFinder.faqs.map(([question, answer]) => `<details><summary>${escapeHtml(question)}</summary><p>${escapeHtml(answer)}</p></details>`).join("")}</section>${blocks.sources(plantFinder)}<p>${link(petToxicity.path, "Plantas tóxicas para gatos y perros")}</p></article>`),
    schema: { "@context": "https://schema.org", "@graph": plantFinderSchema() },
  },
  {
    path: "/chatbot",
    title: "Preguntas sobre plantas: asistente de cuidados · PlantLive",
    description: "Pregunta cómo cuidar una planta: riego, luz, hojas amarillas, abono, sustrato, plagas, trasplante y propagación.",
    body: shell(`<section class="section"><p class="kicker">ASISTENTE DE PLANTAS</p><h1>Resuelve tus dudas sobre plantas</h1><p>Consulta preguntas sobre cuidados, riego, luz, abono, plagas, sustrato y trasplantes.</p>${link("/blog", "Consultar las guías de plantas")}</section>`),
  },
  ...[
    ["/sobre-nosotros", "Sobre PlantLive", "Conoce PlantLive y nuestra forma de ayudarte a cuidar tus plantas con información y seguimiento personalizados."],
    ["/privacidad", "Política de privacidad · PlantLive", "Información sobre privacidad y tratamiento de datos en PlantLive."],
    ["/condiciones", "Condiciones de uso · PlantLive", "Condiciones aplicables al uso de PlantLive."],
  ].map(([path, title, description]) => ({
    path, title, description,
    body: shell(`<section class="section"><h1>${escapeHtml(title.replace(" · PlantLive", ""))}</h1><p>${escapeHtml(description)}</p></section>`),
  })),
];

for (const page of seoLandingPages) {
  routes.push({
    path: `/${page.slug}`,
    title: `${page.title} · PlantLive`,
    description: page.description,
    body: landingMarkup(page),
    schema: { "@context": "https://schema.org", "@graph": [
      { "@type": "Article", headline: page.title, description: page.description, mainEntityOfPage: `${site}/${page.slug}`, author: { "@type": "Organization", name: "PlantLive", alternateName: "Plant Live" }, inLanguage: "es" },
      { "@type": "FAQPage", mainEntity: page.faqs.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) },
    ] },
  });
}

for (const article of blogArticles) {
  routes.push({
    path: `/blog/${article.slug}`,
    title: `${article.title} · PlantLive`,
    description: article.description,
    body: articleMarkup(article),
    schema: { "@context": "https://schema.org", "@type": "Article", headline: article.title, description: article.description, mainEntityOfPage: `${site}/blog/${article.slug}`, ...articleDates(article), author: { "@type": "Organization", name: "PlantLive" }, inLanguage: "es" },
  });
}

for (const plant of plantGuides) {
  routes.push({
    path: `/plantas-guia/${plant.slug}`,
    title: `${plant.title} · PlantLive`,
    description: plant.description,
    body: guideMarkup(plant),
    schema: { "@context": "https://schema.org", "@graph": [
      { "@type": "Article", headline: plant.title, description: plant.description, mainEntityOfPage: `${site}/plantas-guia/${plant.slug}`, ...articleDates(plant), author: { "@type": "Organization", name: "PlantLive" }, about: { "@type": "Thing", name: plant.commonName, alternateName: [plant.scientificName, ...plant.aliases] }, inLanguage: "es" },
      { "@type": "FAQPage", mainEntity: plant.faqs.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) },
    ] },
  });
}

for (const route of routes) {
  const canonical = `${site}${route.path === "/" ? "/" : route.path}`;
  const schema = route.schema ? `<script id="plantlive-static-structured-data" type="application/ld+json">${JSON.stringify(route.schema).replaceAll("<", "\\u003c")}</script>` : "";
  let html = template
    .replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(route.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${escapeHtml(route.description)}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${canonical}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${escapeHtml(route.title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${escapeHtml(route.description)}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, `<meta property="og:url" content="${canonical}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*"\s*\/>/, `<meta name="twitter:title" content="${escapeHtml(route.title)}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${escapeHtml(route.description)}" />`)
    .replace("</head>", `${schema}</head>`)
    .replace('<div id="root"></div>', `<div id="root">${route.body}</div>`);
  const output = route.path === "/" ? join(dist, "index.html") : join(dist, route.path.slice(1), "index.html");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, html, "utf8");
}

console.log(`Prerendered ${routes.length} public routes for search engines.`);
