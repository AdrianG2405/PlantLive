const KEY = "plantlive-theme";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

export const getTheme = () => {
  try { return localStorage.getItem(KEY) || "auto"; } catch { return "auto"; }
};

export function applyTheme(theme = getTheme()) {
  const dark = theme === "dark" || (theme === "auto" && media().matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1712" : "#123f31");
}

export function setTheme(theme) {
  try { localStorage.setItem(KEY, theme); } catch { /* Se mantiene durante esta visita. */ }
  applyTheme(theme);
}

export function watchSystemTheme() {
  media().addEventListener?.("change", () => applyTheme());
}
