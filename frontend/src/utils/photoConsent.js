import { userDataApi } from "../services/plantliveApi";

// Pide permiso una sola vez antes de enviar fotos a los proveedores de IA.
export async function requestPhotoConsent() {
  const settings = await userDataApi.settings();
  if (settings.aiConsent) return true;
  const accepted = window.confirm("Para analizar tus fotos, PlantLive las envía a servicios externos de IA (Google Gemini, Plant.id y Pl@ntNet). ¿Lo aceptas? Puedes cambiarlo cuando quieras en Ajustes.");
  if (accepted) await userDataApi.updateSettings({ aiConsent: true });
  return accepted;
}
