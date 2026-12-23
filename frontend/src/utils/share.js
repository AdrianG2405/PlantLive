export const SHARE_URL = "https://www.plantlive.es/diagnostico?utm_source=compartido";

const MAX = 220;

// Recorta por el final de una frase; si no hay ninguna, por el de una palabra.
function shorten(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= MAX) return clean;
  const cut = clean.slice(0, MAX);
  const sentence = cut.lastIndexOf(". ");
  return sentence > 60 ? cut.slice(0, sentence + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

// Solo lleva el resultado: ni las fotos ni lo que la persona haya escrito.
export function diagnosisShareText(sections, plantName) {
  const find = (word) => sections.find((section) => section.title.includes(word))?.text;
  const cause = find("CAUSA");
  const action = find("HACER");
  return [
    "🌿 He analizado mi planta con PlantLive",
    plantName && `Planta: ${plantName}`,
    cause && `Qué le puede pasar: ${shorten(cause)}`,
    action && `Qué hacer: ${shorten(action)}`,
    `Prueba gratis con la tuya: ${SHARE_URL}`,
  ].filter(Boolean).join("\n\n");
}

// Devuelve "shared", "copied" o "cancelled"; falla si no se puede ni compartir ni copiar.
export async function shareText(text) {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (error) {
      if (error?.name === "AbortError") return "cancelled";
    }
  }
  await navigator.clipboard.writeText(text);
  return "copied";
}
