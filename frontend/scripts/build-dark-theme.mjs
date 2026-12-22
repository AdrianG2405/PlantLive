// Genera src/dark.css a partir de src/App.css. Ejecuta `npm run theme:dark`
// después de cambiar colores en App.css; no edites dark.css a mano.
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const src = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const root = postcss.parse(await readFile(join(src, "App.css"), "utf8"));
const COLOR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\bwhite\b/gi;

function parse(value) {
  if (/^white$/i.test(value)) return [255, 255, 255, 1];
  if (value[0] === "#") {
    let hex = value.slice(1);
    if (hex.length < 5) hex = [...hex].map((c) => c + c).join("");
    const n = [0, 2, 4, 6].map((i) => hex.slice(i, i + 2)).filter(Boolean).map((p) => parseInt(p, 16));
    return [n[0], n[1], n[2], n[3] === undefined ? 1 : n[3] / 255];
  }
  const n = value.match(/[\d.]+/g).map(Number);
  return [n[0], n[1], n[2], n[3] ?? 1];
}
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [150, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
const out = (h, s, l, a) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}% / ${+a.toFixed(2)})`;
const accent = (c) => { const [h, s, l] = hsl(c); return h > 60 && h < 100 && s > .55 && l > .5 && l < .85; };

const surface = (value) => {
  const c = parse(value), [h, s, l] = hsl(c);
  // Los brillos lima translúcidos resultan demasiado intensos sobre fondo oscuro.
  if (accent(c) && c[3] < .7) return out(h, s * .7, l * .8, c[3] * .3);
  if (l < .6 || c[3] < .4 || accent(c)) return value;
  // Los tonos casi blancos pasan al verde de la marca; solo los avisos conservan su color.
  const chroma = s * (1 - Math.abs(2 * l - 1));
  return out(chroma < .13 ? 155 : h, .28, .1 + (1 - l) * .55, c[3]);
};
const line = (value) => {
  const c = parse(value), [, s, l] = hsl(c);
  return l < .6 || c[3] < .4 ? value : out(155, Math.min(s || .2, .25), .24, c[3]);
};
const ink = (value) => {
  const c = parse(value), [h, s, l] = hsl(c);
  return l > .58 ? value : out(h, Math.min(s, .5), .84 - l * .22, c[3]);
};

function transform(rule) {
  const lines = [];
  const background = rule.nodes.filter((d) => /^background(-color)?$/.test(d.prop)).at(-1)?.value || "";
  const onAccent = /var\(--lime\)/.test(background) || (background.match(COLOR) || []).some((v) => accent(parse(v)) && parse(v)[3] > .7);
  rule.walkDecls((decl) => {
    let value = decl.value;
    if (/^background(-color|-image)?$/.test(decl.prop)) value = value.replace(COLOR, surface);
    else if (/^(border|outline)/.test(decl.prop) && !/radius|width|style|collapse|spacing/.test(decl.prop)) value = value.replace(COLOR, line);
    else if (decl.prop === "color") {
      if (onAccent) value = value.replace(/var\(--(ink|green|muted)\)/g, "#102b22");
      else value = value.replace(COLOR, ink).replace(/var\(--green(-2)?\)/g, "var(--green-text)");
    } else return;
    lines.push(`${decl.prop}:${value}${decl.important ? "!important" : ""}`);
  });
  return lines;
}

function visit(container) {
  let css = "";
  container.each((node) => {
    if (node.type === "atrule" && node.name === "media") {
      const inner = visit(node);
      if (inner) css += `@media ${node.params}{\n${inner}}\n`;
    } else if (node.type === "rule" && node.selector.trim() !== ":root") {
      const lines = transform(node);
      if (!lines.length) return;
      const selector = node.selectors.map((s) => `[data-theme="dark"] ${s}`).join(",");
      css += `${selector}{${lines.join(";")}}\n`;
    }
  });
  return css;
}

const css = `/* Archivo generado por scripts/build-dark-theme.mjs: no editar a mano. */
:root[data-theme="dark"]{color-scheme:dark;--ink:#e6f1ea;--muted:#9db3a8;--line:#24382f;--cream:#0f1d17;--surface:#14241d;--green-text:#a8dcbf;--shadow-sm:0 4px 16px rgba(0,0,0,.3);--shadow-lg:0 28px 70px rgba(0,0,0,.45);color:#e6f1ea;background:#0b1712}
${visit(root)}`;
await writeFile(join(src, "dark.css"), css, "utf8");
console.log(`Tema oscuro generado: ${Math.round(css.length / 1024)} KB`);
