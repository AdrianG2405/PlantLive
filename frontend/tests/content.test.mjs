import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { articleDetails } from "../src/data/articleDetails.js";
import { articleBySlug, blogArticles } from "../src/data/blogArticles.js";
import { diagnosisInfo } from "../src/data/diagnosisInfo.js";
import { finderQuestions, findPlants, plantFinder } from "../src/data/plantFinder.js";
import { petToxicity, searchToxicPlants, toxicLevels, toxicPlants } from "../src/data/petToxicity.js";
import { journalPhotos, withNote, withoutPhoto, withPhoto } from "../src/utils/plantJournal.js";
import { plantGuides } from "../src/data/plantGuides.js";
import { seoLandingPages } from "../src/data/seoLandingPages.js";
import { diagnosisShareText, SHARE_URL } from "../src/utils/share.js";
import { clearDraft, readDraft, saveDraft } from "../src/utils/photoDraft.js";

test("todas las guías públicas están en el sitemap y no se repiten", async () => {
  const sitemap = await readFile(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  const paths = [
    petToxicity.path,
    plantFinder.path,
    ...blogArticles.map((item) => `/blog/${item.slug}`),
    ...plantGuides.map((item) => `/plantas-guia/${item.slug}`),
    ...seoLandingPages.map((item) => `/${item.slug}`),
  ];
  assert.equal(new Set(paths).size, paths.length);
  for (const path of paths) assert.ok(sitemap.includes(`<loc>https://www.plantlive.es${path}</loc>`), path);
});

test("la foto pendiente se conserva un día y después se descarta", () => {
  saveDraft({ photos: ["data:image/jpeg;base64,AA"], symptoms: "manchas" }, 1000);
  assert.equal(readDraft(2000).symptoms, "manchas");
  assert.equal(readDraft(1000 + 25 * 60 * 60 * 1000), null);
  assert.equal(readDraft(2000), null);
  clearDraft();
});

test("los artículos ampliados están completos y enlazan a páginas que existen", () => {
  for (const [slug, detail] of Object.entries(articleDetails)) {
    assert.ok(articleBySlug[slug]?.updated, slug);
    for (const row of detail.table.rows) assert.equal(row.length, detail.table.headers.length, row[0]);
    for (const related of detail.related) assert.ok(articleBySlug[related] && related !== slug, related);
    for (const guide of detail.guides) assert.ok(plantGuides.some((plant) => plant.slug === guide), guide);
  }
  for (const article of blogArticles) assert.ok((articleDetails[article.slug] || article).sections.length, article.slug);
});

test("las fichas ampliadas están completas y enlazan a páginas que existen", () => {
  for (const plant of plantGuides.filter((item) => item.updated)) {
    for (const row of plant.table.rows) assert.equal(row.length, plant.table.headers.length, row[0]);
    for (const related of plant.related) assert.ok(plantGuides.some((item) => item.slug === related) && related !== plant.slug, related);
    for (const article of plant.articles) assert.ok(articleBySlug[article], article);
  }
});

test("los enlaces de las tablas llevan a artículos que existen", () => {
  const tables = [diagnosisInfo.table, ...Object.values(articleDetails).map((detail) => detail.table)];
  for (const cell of tables.flatMap((table) => table.rows.flat()).filter((item) => item.to)) assert.ok(articleBySlug[cell.to.replace("/blog/", "")], cell.to);
  for (const row of diagnosisInfo.table.rows) assert.equal(row.length, diagnosisInfo.table.headers.length, row[0]);
});

test("el texto para compartir es corto, lleva el enlace y no incluye el resto del análisis", () => {
  const long = "Riega solo cuando la tierra esté seca y vacía siempre el plato. ".repeat(12);
  const text = diagnosisShareText([
    { title: "LO QUE VEO", text: "detalle que no se comparte" },
    { title: "CAUSA MÁS PROBABLE", text: "Exceso de riego." },
    { title: "QUÉ HACER AHORA", text: long },
  ], "Poto");
  assert.ok(text.includes("Planta: Poto") && text.includes("Exceso de riego.") && text.endsWith(SHARE_URL));
  assert.ok(!text.includes("detalle que no se comparte"));
  assert.ok(text.length < 480, String(text.length));
  assert.ok(diagnosisShareText([{ title: "Resultado del análisis", text: "x" }]).endsWith(SHARE_URL));
});

test("el buscador de plantas tóxicas encuentra por nombre común, sin tildes y no mezcla especies", () => {
  assert.equal(new Set(toxicPlants.map((item) => item.slug)).size, toxicPlants.length);
  for (const item of toxicPlants) {
    assert.ok(toxicLevels.some((level) => level.id === item.level), item.name);
    if (item.guide) assert.ok(plantGuides.some((guide) => guide.slug === item.guide), item.guide);
  }
  const levels = (query) => searchToxicPlants(query).map((item) => item.level).sort();
  assert.deepEqual(levels("Costilla de Adán"), ["toxica"]);
  assert.deepEqual(levels("CALATEA"), ["segura"]);
  assert.deepEqual(levels("planta del dinero"), ["segura", "toxica"]);
  assert.deepEqual(levels("bambu"), ["segura", "toxica"]);
  assert.deepEqual(levels("azucena"), ["grave"]);
  assert.deepEqual(levels("zzzz"), []);
});

test("cualquier respuesta recomienda plantas y con mascotas nunca salen tóxicas", () => {
  const [lights, cares, pets] = finderQuestions.map((question) => question.options.map((option) => option.value));
  for (const light of lights) for (const care of cares) for (const pet of pets) {
    const plants = findPlants({ light, care, pets: pet });
    assert.ok(plants.length >= 1, `${light} ${care} ${pet}`);
    for (const plant of plants) {
      assert.ok(plant.light.includes(light) && plant.care <= Number(care), plant.name);
      if (pet === "si") assert.equal(toxicPlants.find((item) => item.slug === plant.slug).level, "segura", plant.name);
    }
  }
});

test("el seguimiento guarda fecha y nota de cada foto y respeta las fotos antiguas", () => {
  let plant = { gallery: ["a"], plantPhoto: "a" };
  plant = { ...plant, ...withPhoto(plant, "b", "2026-12-23") };
  plant = { ...plant, ...withNote(plant, "b", "Hoja nueva") };
  assert.deepEqual(journalPhotos(plant), [{ url: "a", number: 1, date: "", note: "" }, { url: "b", number: 2, date: "2026-12-23", note: "Hoja nueva" }]);
  assert.equal(plant.plantPhoto, "a");
  plant = { ...plant, ...withoutPhoto(plant, "a") };
  assert.equal(plant.plantPhoto, "b");
  plant = { ...plant, ...withoutPhoto(plant, "b") };
  assert.deepEqual([plant.gallery, plant.photoLog, plant.plantPhoto], [[], {}, null]);
});
