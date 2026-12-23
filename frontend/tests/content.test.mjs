import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { blogArticles } from "../src/data/blogArticles.js";
import { plantGuides } from "../src/data/plantGuides.js";
import { seoLandingPages } from "../src/data/seoLandingPages.js";
import { clearDraft, readDraft, saveDraft } from "../src/utils/photoDraft.js";

test("todas las guías públicas están en el sitemap y no se repiten", async () => {
  const sitemap = await readFile(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  const paths = [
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
