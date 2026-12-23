import { useEffect, useRef, useState } from "react";
import { Bot, Camera, ImagePlus, Leaf, Send, Trash2, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { askPlantLive, userDataApi } from "../services/plantliveApi";
import { trackEvent } from "../utils/analytics";
import { prepareImage } from "../utils/image";
import { capturePhoto } from "../utils/nativeCamera";
import { saveDraft } from "../utils/photoDraft";

const welcome = {
  role: "assistant",
  content: "Hola, soy el asistente botánico de PlantLive. Pregúntame sobre riego, trasplantes, sustratos, luz o cualquier cuidado.",
};

export function PlantChatbot({ plants, authenticated, notify }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([welcome]);
  const [question, setQuestion] = useState("");
  const [plantId, setPlantId] = useState("");
  const [image, setImage] = useState("");
  const [loading, setLoading] = useState(false);
  // Lo que falta para poder enviar: "account" (iniciar sesión) o "consent" (permiso para la foto).
  const [pending, setPending] = useState("");
  const [slow, setSlow] = useState(false);
  const messagesEnd = useRef(null);
  const resume = useRef(false);
  useEffect(() => {
    if (!authenticated || !resume.current) return;
    resume.current = false;
    setOpen(true);
  }, [authenticated]);
  useEffect(() => {
    if (!loading) return undefined;
    const timer = window.setTimeout(() => setSlow(true), 12000);
    return () => { window.clearTimeout(timer); setSlow(false); };
  }, [loading]);
  useEffect(() => { messagesEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages, loading, open, pending]);

  useEffect(() => {
    const openForPlant = (event) => {
      setOpen(true);
      setPlantId(event.detail?.plantId || "");
      setQuestion(event.detail?.question || "");
    };
    window.addEventListener("plantlive:open-chat", openForPlant);
    return () => window.removeEventListener("plantlive:open-chat", openForPlant);
  }, []);

  const loadImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try { setImage((await prepareImage(file, { quality: .8 })).dataUrl); }
    catch (error) { notify(error.message); }
  };

  const goToAccount = (mode) => {
    resume.current = true;
    setPending(""); setOpen(false);
    navigate("/acceso", { state: { from: "/chatbot", mode } });
  };
  const analyzeAsGuest = () => {
    saveDraft({ photos: [image], symptoms: question.trim(), diagnosis: "", identifiedPlant: null });
    setPending(""); setOpen(false); setImage("");
    if (pathname === "/diagnostico") window.location.reload();
    else navigate("/diagnostico");
  };
  const acceptConsent = async () => {
    try {
      await userDataApi.updateSettings({ aiConsent: true });
      setPending("");
      await send();
    } catch (error) { reply(error.message); }
  };
  // Los avisos se muestran dentro del chat, donde no los tapa la propia ventana.
  const reply = (content) => setMessages((current) => [...current, { role: "assistant", content, notice: true }]);

  const send = async (event) => {
    event?.preventDefault();
    const text = question.trim() || (image ? "¿Qué observas en esta planta?" : "");
    if (!text || loading) return;
    if (!authenticated) { setPending("account"); return; }
    setLoading(true);
    if (image) {
      try {
        if (!(await userDataApi.settings()).aiConsent) { setPending("consent"); setLoading(false); return; }
      } catch (error) { reply(error.message); setLoading(false); return; }
    }
    setPending("");
    const plant = plants.find((item) => item.instanceId === plantId);
    const userMessage = { role: "user", content: text, image };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setQuestion("");
    try {
      const data = await askPlantLive({
        pregunta: text,
        planta: plant?.nombreCientifico,
        contexto: plant ? JSON.stringify({
          ubicacion: plant.homeLocation || plant.ubicacion,
          sustrato: plant.currentSubstrate || plant.sustrato,
          maceta: plant.potSize,
          luz: plant.exposure || plant.luz,
          fotoPlantaGuardada: plant.plantPhoto || undefined,
          fotoSustratoGuardada: plant.substratePhoto || undefined,
          proximoRiego: plant.nextWater,
          proximoAbono: plant.nextFeed,
        }) : undefined,
        // Solo el texto: reenviar las fotos anteriores hacía lento cada mensaje.
        historial: nextMessages.slice(1, -1).filter((message) => !message.notice).slice(-6).map(({ role, content }) => ({ role, content })),
        imagen: image || undefined,
      });
      setMessages((current) => [...current, { role: "assistant", content: data.respuesta }]);
      trackEvent("chatbot_question_answered", { has_plant_context: Boolean(plant), has_image: Boolean(image) });
    } catch (error) {
      // La pregunta vuelve al cuadro de texto y la foto sigue adjunta para reenviarlas.
      setMessages((current) => current.filter((message) => message !== userMessage));
      setQuestion((current) => current || text);
      reply(`${error.message.replace(/\.$/, "")}. No se ha perdido nada: pulsa enviar para probar otra vez.`);
    } finally {
      setLoading(false);
    }
  };

  return <>
    <button className={`chat-launcher ${open ? "is-open" : ""}`} onClick={() => setOpen(!open)} aria-label={open ? "Cerrar asistente" : "Abrir asistente botánico"}>
      {open ? <X size={23} /> : <Bot size={25} />}
      {!open && <span>Pregunta a PlantLive</span>}
    </button>
    {open && <section className="plant-chat" aria-label="Asistente botánico">
      <header><span><Leaf size={19} /></span><div><b>Asistente PlantLive</b><small>Consejos botánicos con IA</small></div><button onClick={() => setOpen(false)} aria-label="Cerrar"><X size={18} /></button></header>
      {!!plants.length && <select value={plantId} onChange={(event) => setPlantId(event.target.value)}>
        <option value="">Pregunta general</option>
        {plants.map((plant) => <option key={plant.instanceId} value={plant.instanceId}>{plant.nickname || plant.nombreComun}</option>)}
      </select>}
      <div className="chat-messages">
        {messages.map((message, index) => <div key={index} className={`chat-message ${message.role}`}>{message.image && <img className="chat-message-image" src={message.image} alt="Imagen enviada al asistente" />}{message.content}</div>)}
        {loading && <div className="chat-message assistant chat-typing"><i /><i /><i /></div>}
        {loading && slow && <div className="chat-message assistant">Hay mucha demanda y tardo más de lo normal. Dame un minuto…</div>}
        {pending === "account" && !authenticated && <div className="chat-message assistant chat-step" role="alert"><p>Para chatear necesitas una cuenta gratuita. Si ya la tienes, entra y podrás enviar {image ? "tu mensaje y tu foto" : "tu mensaje"} sin repetirlo.</p><button type="button" className="main" onClick={() => goToAccount("register")}>Crear cuenta gratis</button><button type="button" onClick={() => goToAccount("login")}>Ya tengo cuenta</button>{image && <button type="button" onClick={analyzeAsGuest}>Analizar la foto sin cuenta</button>}</div>}
        {pending === "consent" && <div className="chat-message assistant chat-step" role="alert"><p>Para ver tu foto, la enviamos a la IA de Google (Gemini). ¿Lo aceptas? Puedes cambiarlo en Ajustes.</p><button type="button" className="main" onClick={acceptConsent}>Aceptar y enviar</button><button type="button" onClick={() => setPending("")}>Ahora no</button></div>}
        <div ref={messagesEnd} />
      </div>
      {messages.length === 1 && <button className="chat-suggestion" onClick={() => setQuestion("¿Puedo pasar mi lucky bamboo de agua a tierra?")}>¿Puedo pasar mi lucky bamboo a tierra?</button>}
      {image && <div className="chat-image-context"><img src={image} alt="Foto adjunta" /><span><b>Foto añadida al contexto</b><small>Puedes seguir preguntando sobre ella</small></span><button onClick={() => setImage("")} aria-label="Quitar fotografía"><Trash2 size={16} /></button></div>}
      <form className="chat-composer" onSubmit={send}><div className="chat-photo-actions"><button type="button" className="chat-attach" title="Hacer una foto" onClick={() => capturePhoto(loadImage, notify)}><Camera size={19} /></button><label className="chat-attach" title="Elegir de la galería"><ImagePlus size={19} /><input type="file" accept="image/jpeg,image/png,image/webp" onChange={loadImage} /></label></div><textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={image ? "Pregunta algo sobre la foto…" : "Escribe tu pregunta…"} maxLength={800} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} /><button disabled={(!question.trim() && !image) || loading} aria-label="Enviar"><Send size={18} /></button></form>
      <small className="chat-disclaimer">Orientación general. Ante intoxicaciones o riesgos graves, consulta a un profesional.</small>
    </section>}
  </>;
}
