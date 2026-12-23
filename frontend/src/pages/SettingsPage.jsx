import { useCallback, useEffect, useState } from "react";
import { Bell, Brain, CloudSun, Clock, Download, GraduationCap, KeyRound, LocateFixed, LogOut, MapPin, Palette, Save, Search, ShieldCheck, Trash2 } from "lucide-react";
import { authApi, userDataApi } from "../services/plantliveApi";
import { LoadError } from "../components/LoadError";
import { useAuth } from "../contexts/authStore";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { isoDate } from "../utils/dates";
import { getTheme, setTheme } from "../utils/theme";

export function SettingsPage({ notify }) {
  const { logout, clearSession } = useAuth();
  const [theme, updateTheme] = useState(getTheme);
  const [cityQuery, setCityQuery] = useState("");
  const [cities, setCities] = useState([]);
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testingNotification, setTestingNotification] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", next: "" });
  const [deletion, setDeletion] = useState({ password: "", confirmation: "" });
  const [weatherPreview, setWeatherPreview] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    userDataApi.settings().then(setSettings).catch((error) => { setFailed(true); notify(error.message); });
  }, [notify]);
  useEffect(() => { load(); }, [load]);
  if (!settings && failed) return <LoadError onRetry={load} />;
  if (!settings) return <div className="route-loading">Cargando ajustes…</div>;
  const save = async () => {
    setSaving(true);
    try { setSettings(await userDataApi.updateSettings(settings)); notify("Preferencias guardadas."); }
    catch (error) { notify(error.message); }
    finally { setSaving(false); }
  };
  const testNotification = async () => {
    setTestingNotification(true);
    try {
      if (Capacitor.isNativePlatform()) {
        let permission = await LocalNotifications.checkPermissions();
        if (permission.display !== "granted") permission = await LocalNotifications.requestPermissions();
        if (permission.display !== "granted") throw new Error("Android no ha concedido permiso para mostrar notificaciones.");
        await LocalNotifications.schedule({ notifications: [{
          id: Math.floor(Date.now() % 2147483647),
          title: "PlantLive · Notificación de prueba",
          body: "Los avisos de cuidados están funcionando correctamente.",
          schedule: { at: new Date(Date.now() + 1500) },
          extra: { source: "plantlive-test" },
        }] });
        notify("Prueba nativa programada. Aparecerá en unos segundos.");
      } else {
        await userDataApi.testNotification();
        notify("Notificación de prueba enviada.");
      }
    } catch (error) {
      notify(error.message);
    } finally {
      setTestingNotification(false);
    }
  };
  const changePassword = async (event) => {
    event.preventDefault();
    try {
      await authApi.changePassword(passwords.current, passwords.next);
      notify("Contraseña actualizada. Inicia sesión de nuevo.");
      await logout();
    } catch (error) { notify(error.message); }
  };
  const exportData = async () => {
    try {
      const data = await userDataApi.exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url; link.download = `plantlive-datos-${isoDate()}.json`; link.click();
      URL.revokeObjectURL(url);
      notify("Copia de tus datos descargada.");
    } catch (error) { notify(error.message); }
  };
  const logoutEverywhere = async () => {
    try { await authApi.logoutAll(); } finally { await logout(); }
  };
  const locateWeather = () => {
    if (!navigator.geolocation) return notify("Este navegador no permite obtener la ubicación.");
    navigator.geolocation.getCurrentPosition(({ coords }) => saveWeather(coords.latitude, coords.longitude, "Ubicación aproximada"),
      () => notify("No se concedió permiso de ubicación. Puedes escribir tu ciudad."), { enableHighAccuracy: false, timeout: 10000 });
  };
  const saveWeather = async (rawLatitude, rawLongitude, label) => {
      // Dos decimales equivalen a 1 km aproximadamente: suficiente para el clima.
      const latitude = Number(rawLatitude).toFixed(2), longitude = Number(rawLongitude).toFixed(2);
      const place = { weatherEnabled: true, weatherLatitude: latitude, weatherLongitude: longitude, weatherLocation: label.slice(0, 120) };
      try {
        await userDataApi.updateSettings(place);
        setSettings((current) => ({ ...current, ...place }));
        setCities([]); setCityQuery("");
        notify(`Clima local activado: ${label}.`);
      } catch (error) { notify(error.message); return; }
      try {
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,precipitation&timezone=auto`);
        setWeatherPreview((await response.json()).current);
      } catch { notify("Ubicación guardada; no se pudo cargar la vista previa del clima."); }
  };
  const searchCity = async (event) => {
    event.preventDefault();
    if (cityQuery.trim().length < 2) return;
    try {
      const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery.trim())}&count=5&language=es`);
      const found = (await response.json()).results || [];
      setCities(found);
      if (!found.length) notify("No encontramos esa ciudad.");
    } catch { notify("No se pudo buscar la ciudad. Inténtalo de nuevo."); }
  };
  const chooseTheme = (value) => { setTheme(value); updateTheme(value); };
  const deleteAccount = async (event) => {
    event.preventDefault();
    if (deletion.confirmation !== "ELIMINAR") return notify("Escribe ELIMINAR para confirmar.");
    try {
      await userDataApi.deleteAccount(deletion.password, deletion.confirmation);
      clearSession();
      window.location.assign("/");
    } catch (error) { notify(error.message); }
  };
  return <><section className="page-banner"><span className="kicker">TU CUENTA</span><h1>Ajustes y privacidad</h1><p>Decide cómo y cuándo quieres que PlantLive te ayude.</p></section>
    <section className="section settings-page"><div className="settings-card"><h2><Palette size={21} /> Apariencia</h2><div className="theme-picker" role="group" aria-label="Tema de la aplicación">{[["auto", "Automático"], ["light", "Claro"], ["dark", "Oscuro"]].map(([value, label]) => <button type="button" key={value} aria-pressed={theme === value} onClick={() => chooseTheme(value)}>{label}</button>)}</div></div>
    <div className="settings-card"><h2><Bell size={21} /> Recordatorios</h2>
      <label>Zona horaria<select value={settings.timezone} onChange={(event) => setSettings({ ...settings, timezone: event.target.value })}><option>Europe/Madrid</option><option>Europe/London</option><option>America/New_York</option><option>America/Mexico_City</option><option>America/Argentina/Buenos_Aires</option></select></label>
      <label>Hora preferida<div className="setting-inline"><Clock size={17} /><input type="time" value={`${String(settings.reminderHour).padStart(2, "0")}:${String(settings.reminderMinute ?? 0).padStart(2, "0")}`} onChange={(event) => { const [hour, minute] = event.target.value.split(":").map(Number); setSettings({ ...settings, reminderHour: hour, reminderMinute: minute }); }} /></div></label>
      <Toggle label="Notificaciones emergentes" checked={settings.pushNotifications} onChange={(value) => setSettings({ ...settings, pushNotifications: value })} />
      <button type="button" className="secondary-action" onClick={testNotification} disabled={testingNotification}><Bell size={17} /> {testingNotification ? "Enviando prueba…" : "Enviar notificación de prueba"}</button>
    </div>
    <div className="settings-card"><h2><GraduationCap size={21} /> Guía de primer uso</h2><p>Repasa cómo añadir una planta, personalizar sus condiciones y utilizar el calendario, el diagnóstico y el chatbot.</p><button type="button" className="secondary-action" onClick={() => window.dispatchEvent(new Event("plantlive:open-onboarding"))}><GraduationCap size={17} /> Volver a ver la guía</button></div>
    <div className="settings-card"><h2><Brain size={21} /> Inteligencia artificial</h2><div className="consent-copy"><ShieldCheck size={24} /><p>El modo avanzado envía la fotografía a proveedores tecnológicos especializados. Actívalo solo si aceptas este procesamiento externo; encontrarás el detalle en la política de privacidad.</p></div>
      <Toggle label="Acepto el análisis mediante servicios externos" checked={settings.aiConsent} onChange={(value) => setSettings({ ...settings, aiConsent: value })} />
    </div>
    <div className="settings-card"><h2><CloudSun size={21} /> Clima local opcional</h2><p>Utiliza una ubicación aproximada para adelantar revisiones con calor intenso o espaciarlas cuando hace frío o llueve. PlantLive no guarda tu dirección.</p><Toggle label="Adaptar cuidados al clima local" checked={settings.weatherEnabled} onChange={(value) => setSettings({ ...settings, weatherEnabled: value })} /><form className="city-search" onSubmit={searchCity}><input value={cityQuery} onChange={(event) => setCityQuery(event.target.value)} placeholder="Tu ciudad" aria-label="Tu ciudad" /><button className="secondary-action"><Search size={17} /> Buscar</button></form>{!!cities.length && <div className="city-results">{cities.map((city) => <button type="button" key={city.id} onClick={() => saveWeather(city.latitude, city.longitude, city.name)}><MapPin size={15} /> {[city.name, city.admin1, city.country].filter(Boolean).join(", ")}</button>)}</div>}{!Capacitor.isNativePlatform() && <button type="button" className="secondary-action" onClick={locateWeather}><LocateFixed size={17} /> Usar mi ubicación aproximada</button>}{settings.weatherLatitude && <small className="weather-location">{settings.weatherLocation}: {settings.weatherLatitude}, {settings.weatherLongitude}</small>}{weatherPreview && <div className="weather-preview"><b>{weatherPreview.temperature_2m} °C</b><span>Humedad {weatherPreview.relative_humidity_2m}% · Precipitación {weatherPreview.precipitation} mm</span></div>}</div>
    <button className="primary settings-save" onClick={save} disabled={saving}><Save size={18} /> {saving ? "Guardando…" : "Guardar preferencias"}</button>
    <div className="settings-card account-security"><h2><KeyRound size={21} /> Seguridad de la cuenta</h2>
      <form onSubmit={changePassword}><label>Contraseña actual<input type="password" required value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} /></label><label>Nueva contraseña<input type="password" required minLength="8" value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} placeholder="Al menos 8 caracteres" /></label><button className="primary">Cambiar contraseña</button></form>
      <button className="secondary-action" onClick={logoutEverywhere}><LogOut size={17} /> Cerrar todas las sesiones</button>
    </div>
    <div className="settings-card"><h2><Download size={21} /> Tus datos</h2><p>Descarga una copia en formato JSON con tus plantas, cuidados, tareas y diagnósticos.</p><button className="secondary-action" onClick={exportData}><Download size={17} /> Descargar mis datos</button></div>
    <div className="settings-card danger-zone"><h2><Trash2 size={21} /> Eliminar cuenta</h2><p>Esta acción elimina definitivamente tu cuenta, plantas, fotografías, diagnósticos, tareas y sesiones.</p><form onSubmit={deleteAccount}><label>Contraseña<input type="password" required value={deletion.password} onChange={(event) => setDeletion({ ...deletion, password: event.target.value })} /></label><label>Escribe ELIMINAR<input required value={deletion.confirmation} onChange={(event) => setDeletion({ ...deletion, confirmation: event.target.value })} /></label><button className="danger" disabled={deletion.confirmation !== "ELIMINAR"}>Eliminar mi cuenta definitivamente</button></form></div>
    </section>
  </>;
}

function Toggle({ label, checked, onChange }) {
  return <label className="toggle-row"><span>{label}</span><button type="button" role="switch" aria-checked={checked} className={checked ? "toggle active" : "toggle"} onClick={() => onChange(!checked)}><span /></button></label>;
}
