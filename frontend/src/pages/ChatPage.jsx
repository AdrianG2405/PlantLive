import { Camera, FlaskConical, LogIn, MessageCircle, Sprout } from "lucide-react";

export function ChatPage({ authenticated }) {
  const openChat = (question = "") => window.dispatchEvent(new CustomEvent("plantlive:open-chat", { detail: { question } }));
  const signIn = () => window.dispatchEvent(new CustomEvent("plantlive:open-chat", { detail: { signIn: true } }));
  return <section className="chat-page"><div className="chat-page-hero"><span className="kicker">CONSEJOS CHATBOT</span><h1>Chatea con el chatbot de PlantLive</h1><p>Pregunta sobre tus plantas, envía una foto tomada al momento y recibe orientación basada en la ficha y las condiciones que has guardado.</p>{authenticated
    ? <button className="primary big" onClick={() => openChat()}><MessageCircle size={19} /> Empezar a chatear</button>
    : <><button className="primary big" onClick={signIn}><LogIn size={19} /> Iniciar sesión para chatear</button><p className="chat-page-note">Necesitas una cuenta de PlantLive. Es gratis y también puedes crearla ahí.</p></>}</div><div className="chat-capabilities"><article><Camera /><h2>Enséñale lo que ves</h2><p>Haz una foto con la cámara o elige una de la galería para preguntar por hojas, sustrato, plagas o señales de estrés.</p></article><article><FlaskConical /><h2>¿Cuándo es mejor abonar?</h2><p>Selecciona una de tus plantas y pregunta por el mejor momento, frecuencia, producto y precauciones según la especie y la estación.</p><button onClick={() => openChat("¿Cuándo es mejor abonar esta planta y qué precauciones debo tener?")}>Preguntar ahora</button></article><article><Sprout /><h2>Consejos sobre cada planta</h2><p>El chatbot utiliza su ubicación, maceta, sustrato, luz y cuidados guardados para darte una respuesta más relevante.</p></article></div></section>;
}
