import { useState } from "react";
import { Eye, EyeOff, KeyRound, Leaf, LogIn, UserPlus } from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/authStore";
import { authApi } from "../services/plantliveApi";
import { trackEvent } from "../utils/analytics";
import { getSavedPassword, hasNativePasswordManager, savePassword } from "../utils/passwordManager";

export function AuthPage({ notify }) {
  const { user, authenticate } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState(location.state?.mode === "register" ? "register" : "login");
  const [form, setForm] = useState({ name: "", email: "", password: "", acceptLegal: false });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [errors, setErrors] = useState({});
  if (user) return <Navigate to={location.state?.from || "/plantas"} replace />;
  const validate = () => {
    const next = {};
    if (mode === "register" && form.name.trim().length < 2) next.name = "Escribe al menos 2 caracteres.";
    const emailPattern = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i;
    if (!emailPattern.test(form.email.trim())) next.email = "Escribe un correo válido, por ejemplo nombre@gmail.com.";
    if (mode !== "forgot" && form.password.length < 8) next.password = "Usa al menos 8 caracteres. No exigimos mayúsculas, números ni símbolos.";
    if (mode === "register" && !form.acceptLegal) next.acceptLegal = "Debes aceptar la privacidad y las condiciones para crear la cuenta.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const submit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      if (mode === "forgot") {
        await authApi.forgotPassword(form.email);
        setRecoverySent(true);
        notify("Si la cuenta existe, recibirás instrucciones de recuperación.");
        return;
      }
      const result = await authenticate(mode, form);
      if (mode === "register" && result?.verificationRequired) {
        trackEvent("sign_up", { method: "email" });
        setVerificationEmail(result.email);
        notify(result.emailSent ? "Te hemos enviado un enlace de verificación." : "Cuenta creada, pero no pudimos enviar el correo. Pulsa «Reenviar correo» en unos minutos.");
        return;
      }
      if (mode === "login") trackEvent("login", { method: "email" });
      if (mode === "login") savePassword(form.email.trim(), form.password).catch(() => {});
      notify(mode === "login" ? "Bienvenido de nuevo." : "Tu cuenta está lista.");
      navigate(location.state?.from || "/plantas", { replace: true });
    } catch (error) {
      // Cuenta sin verificar: se ofrece reenviar el correo en lugar de dejar al usuario bloqueado.
      if (mode === "login" && error.status === 403) setVerificationEmail(form.email.trim());
      notify(error.message);
    } finally { setLoading(false); }
  };
  if (verificationEmail) return <section className="verification-page section"><Leaf size={48} /><h1>Revisa tu correo</h1><p>Busca el enlace que enviamos a <b>{verificationEmail}</b> y ábrelo para activar tu cuenta. Mira también en la carpeta de spam.</p><button className="primary" onClick={async () => { try { await authApi.resendVerification(verificationEmail); notify("Si la cuenta sigue pendiente, recibirás un nuevo enlace."); } catch (error) { notify(error.message); } }}>Reenviar correo</button><button className="auth-switch" onClick={() => { setVerificationEmail(""); setMode("login"); }}>Ya lo he activado: iniciar sesión</button></section>;
  return <section className="auth-page"><div className="auth-art"><span><Leaf size={30} /></span><h1>Tu jardín,<br />siempre contigo.</h1><p>Guarda plantas, diagnósticos y recordatorios en una cuenta personal.</p></div>
    <div className="auth-panel"><div className="auth-card"><span className="kicker">{mode === "login" ? "BIENVENIDO" : mode === "forgot" ? "RECUPERAR ACCESO" : "EMPIEZA TU JARDÍN"}</span><h2>{mode === "login" ? "Iniciar sesión" : mode === "forgot" ? "¿Olvidaste la contraseña?" : "Crear una cuenta"}</h2>
      <p>{mode === "login" ? "Accede a tus plantas y cuidados." : mode === "forgot" ? "Escribe tu email y te enviaremos los pasos para volver a entrar." : "Tus plantas quedarán guardadas en tu perfil."}</p>
      {mode === "login" && hasNativePasswordManager() && <button type="button" className="auth-switch" onClick={async () => { try { const saved = await getSavedPassword(); if (saved) setForm((current) => ({ ...current, email: saved.email, password: saved.password })); } catch { notify("No se eligió ninguna cuenta guardada."); } }}><KeyRound size={17} /> Usar cuenta guardada</button>}
      <form onSubmit={submit} noValidate autoComplete="on">{mode === "register" && <label className={errors.name ? "field-invalid" : ""}>Nombre<input required name="name" autoComplete="name" minLength="2" value={form.name} onChange={(event) => { setForm({ ...form, name: event.target.value }); setErrors({ ...errors, name: "" }); }} placeholder="Tu nombre" aria-invalid={Boolean(errors.name)} />{errors.name && <small className="field-error">{errors.name}</small>}</label>}
        <label className={errors.email ? "field-invalid" : ""}>Email<input required type="email" name="email" inputMode="email" autoComplete={mode === "login" ? "username" : "email"} autoCapitalize="none" spellCheck="false" value={form.email} onChange={(event) => { setForm({ ...form, email: event.target.value }); setErrors({ ...errors, email: "" }); }} placeholder="nombre@gmail.com" aria-invalid={Boolean(errors.email)} />{mode === "register" && !errors.email && <small className="field-help">Te enviaremos un enlace para activar la cuenta.</small>}{errors.email && <small className="field-error">{errors.email}</small>}</label>
        {mode !== "forgot" && <label className={errors.password ? "field-invalid" : ""}>Contraseña<div className="password-field"><input required minLength="8" name="password" autoComplete={mode === "register" ? "new-password" : "current-password"} type={showPassword ? "text" : "password"} value={form.password} onChange={(event) => { setForm({ ...form, password: event.target.value }); setErrors({ ...errors, password: "" }); }} placeholder={mode === "register" ? "Elige tu contraseña" : "Tu contraseña"} aria-invalid={Boolean(errors.password)} /><button type="button" aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>{mode === "register" && !errors.password && <small className="field-help">Como mínimo 8 caracteres; el contenido lo eliges tú.</small>}{errors.password && <small className="field-error">{errors.password}</small>}</label>}
        {mode === "register" && <><label className={`legal-check ${errors.acceptLegal ? "field-invalid" : ""}`}><input required type="checkbox" checked={form.acceptLegal} onChange={(event) => { setForm({ ...form, acceptLegal: event.target.checked }); setErrors({ ...errors, acceptLegal: "" }); }} /><span>Acepto la <a href="/privacidad" target="_blank">política de privacidad</a> y las <a href="/condiciones" target="_blank">condiciones de uso</a>.</span></label>{errors.acceptLegal && <small className="field-error legal-field-error">{errors.acceptLegal}</small>}</>}
        <button className="primary auth-submit" disabled={loading || recoverySent}>{loading ? <span className="spinner" /> : mode === "login" ? <LogIn size={18} /> : <UserPlus size={18} />}{loading ? "Procesando…" : recoverySent ? "Solicitud enviada" : mode === "login" ? "Entrar" : mode === "forgot" ? "Recuperar acceso" : "Crear cuenta"}</button>
      </form>
      {mode === "login" && <button className="auth-switch" onClick={() => { setMode("forgot"); setRecoverySent(false); }}>He olvidado mi contraseña</button>}
      <button className="auth-switch" onClick={() => { setMode(mode === "login" ? "register" : "login"); setRecoverySent(false); setErrors({}); }}>{mode === "login" ? "¿No tienes cuenta? Crear una" : "Volver a iniciar sesión"}</button>
    </div></div>
  </section>;
}
