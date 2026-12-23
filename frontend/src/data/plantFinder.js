import { toxicPlants } from "./petToxicity.js";

// light: sitios donde va bien. care: 1 casi sola, 2 atención normal, 3 pide atención a menudo.
// La toxicidad no se repite aquí: sale de petToxicity.js por su «slug».
const option = (slug, light, care, why) => {
  const { name, scientific, level, note, guide } = toxicPlants.find((item) => item.slug === slug);
  return { slug, name, scientific, guide, note, light, care, why, petSafe: level === "segura" };
};

export const finderPlants = [
  option("cast-iron-plant", ["poca", "media"], 1, "Aguanta la poca luz y los olvidos como casi ninguna. Crece despacio."),
  option("snake-plant", ["poca", "media", "sol"], 1, "Se adapta a casi cualquier sitio y pide muy poca agua."),
  option("golden-pothos", ["poca", "media"], 1, "Crece rápido, cuelga muy bien y se recupera de los despistes."),
  option("parlor-palm", ["poca", "media"], 1, "Una palmera pequeña que lleva bien el interior de una casa."),
  option("kentia-palm", ["poca", "media"], 2, "Elegante y resistente. Es para quien quiere una planta grande."),
  option("peace-lily", ["poca", "media"], 2, "Da flores blancas y se pone mustia cuando le falta agua, así que te avisa."),
  option("spider-plant", ["media"], 1, "Muy agradecida y echa hijos que puedes plantar o regalar."),
  option("haworthia", ["media"], 1, "Suculenta pequeña, perfecta para una mesa junto a la ventana."),
  option("swedish-ivy", ["media"], 2, "Colgante, crece rápido y saca esquejes con mucha facilidad."),
  option("swiss-cheese-plant", ["media"], 2, "Hojas enormes y muy decorativa. Necesita espacio y un tutor."),
  option("money-tree", ["media"], 2, "Un arbolito con el tronco trenzado. Prefiere que no lo cambies de sitio."),
  option("phalaenopsis-orchid", ["media"], 2, "Sus flores duran semanas. Se riega más o menos una vez por semana y se deja escurrir."),
  option("christmas-cactus", ["media"], 2, "Florece en invierno. A diferencia de otros cactus, no quiere sol directo."),
  option("calathea", ["media"], 3, "Hojas espectaculares, pero pide humedad y agua con poca cal."),
  option("boston-fern", ["media"], 3, "Muy frondoso. Su tierra no debe secarse nunca del todo."),
  option("nerve-plant", ["media"], 3, "Pequeña y de colores. Se pone mustia enseguida si se seca."),
  option("hens-and-chickens", ["sol"], 1, "Suculenta en forma de rosa. Quiere sol y muy poca agua."),
  option("jade-plant", ["sol"], 1, "Suculenta que dura muchos años y parece un arbolito."),
  option("aloe", ["sol"], 1, "Resistente. Riégalo solo cuando la tierra esté seca del todo."),
  option("rosemary", ["sol"], 2, "Aromático y útil en la cocina. Mejor en un balcón o una ventana con mucho sol."),
  option("basil", ["sol"], 3, "Para cocinar. Quiere sol y que la tierra no se seque."),
];

export const finderQuestions = [
  { id: "light", title: "¿Cuánta luz tiene el sitio?", options: [
    { value: "poca", label: "Poca", hint: "Lejos de la ventana o interior" },
    { value: "media", label: "Bastante, sin sol directo", hint: "Cerca de una ventana luminosa" },
    { value: "sol", label: "Le da el sol", hint: "Varias horas al día" },
  ] },
  { id: "care", title: "¿Cuánto tiempo le vas a dedicar?", options: [
    { value: "1", label: "Muy poco", hint: "Se me olvida regar" },
    { value: "2", label: "Lo normal", hint: "La miro una vez por semana" },
    { value: "3", label: "Me encanta cuidarlas", hint: "Estoy pendiente" },
  ] },
  { id: "pets", title: "¿Tienes gato o perro?", options: [
    { value: "si", label: "Sí", hint: "Solo verás plantas no tóxicas" },
    { value: "no", label: "No", hint: "Te enseñamos todas" },
  ] },
];

// Nunca recomienda una planta más exigente de lo pedido; primero, las que más se acercan.
export function findPlants({ light, care, pets }, limit = 4) {
  return finderPlants
    .filter((item) => item.light.includes(light) && item.care <= Number(care) && (pets === "no" || item.petSafe))
    .sort((a, b) => b.care - a.care)
    .slice(0, limit);
}

export const plantFinder = {
  path: "/que-planta-me-conviene",
  title: "¿Qué planta me conviene? Descúbrelo en 3 preguntas",
  description: "Responde a tres preguntas sobre tu luz, tu tiempo y tus mascotas y te decimos qué planta de interior te conviene. Gratis y sin registrarte.",
  heading: "¿Qué planta me conviene?",
  lead: "Responde a tres preguntas y te recomendamos plantas para tu casa.",
  faqs: [
    ["¿Cuál es la planta de interior más fácil de cuidar?", "La aspidistra, la lengua de suegra y el poto aguantan muy bien los despistes. Si tienes gato o perro, elige la aspidistra: las otras dos son tóxicas para ellos."],
    ["¿Qué planta pongo si tengo poca luz?", "La aspidistra, la palmera de salón o la lengua de suegra. Ninguna vive sin luz: si no puedes leer de día sin encender una lámpara, acércala a la ventana."],
    ["¿Qué planta puedo tener si tengo gatos?", "Entre las no tóxicas están la cinta, la aspidistra, la calatea, la areca y la orquídea Phalaenopsis. Aun así, evita que las mordisqueen."],
    ["¿Qué planta regalo a alguien que empieza?", "Una cinta o una aspidistra. Son resistentes y no son tóxicas para gatos ni perros, así que aciertas aunque no conozcas bien la casa."],
  ],
  sources: [
    ["Universidad Estatal de Carolina del Norte: fichas de plantas", "https://plants.ces.ncsu.edu/"],
    ["ASPCA: plantas tóxicas y no tóxicas", "https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants"],
  ],
};

export const finderShareText = (plants) => [
  "🌿 PlantLive me recomienda estas plantas para mi casa:",
  plants.map((item) => `• ${item.name}`).join("\n"),
  `¿Cuál te conviene a ti? https://www.plantlive.es${plantFinder.path}?utm_source=compartido`,
].join("\n\n");

export const faqSchema = (faqs) => ({ "@type": "FAQPage", mainEntity: faqs.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) });
export const plantFinderSchema = () => [faqSchema(plantFinder.faqs)];
