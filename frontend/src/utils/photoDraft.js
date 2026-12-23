// Conserva las fotos a medio analizar para que no se pierdan al crear la cuenta,
// verificar el correo o si el móvil cierra la pestaña al abrir la cámara.
const KEY = "plantlive-photo-draft";
const MAX_AGE = 24 * 60 * 60 * 1000;
let memory = null;

export function saveDraft(values, now = Date.now()) {
  memory = { ...values, savedAt: now };
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* Sin almacenamiento queda en memoria. */ }
}

export function clearDraft() {
  memory = null;
  try { localStorage.removeItem(KEY); } catch { /* Nada más que borrar. */ }
}

export function readDraft(now = Date.now()) {
  let draft = memory;
  try { draft = JSON.parse(localStorage.getItem(KEY)) || memory; } catch { /* Se usa la copia en memoria. */ }
  if (!draft) return null;
  if (!Array.isArray(draft.photos) || !draft.photos.length || now - draft.savedAt > MAX_AGE) {
    clearDraft();
    return null;
  }
  return draft;
}
