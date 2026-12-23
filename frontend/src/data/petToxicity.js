// Toxicidad según la ASPCA, comprobada ficha a ficha el 23-12-2026. «slug» es la ficha de la que sale cada dato.
const MOUTH = "Irrita la boca. Puede causar ardor, babeo, vómitos y dificultad para tragar.";

const plant = (level, name, scientific, slug, note = "", aliases = [], guide = "") => ({ level, name, scientific, slug, note, aliases, guide });

export const toxicPlants = [
  plant("grave", "Azucena o lirio (Lilium)", "Lilium", "lily", "Mortal para los gatos: un poco de hoja, de polen o del agua del jarrón puede causarles un fallo de riñón. En perros suele dar solo molestias de estómago.", ["lilium", "lirio oriental", "lirio de pascua", "azucena"]),
  plant("grave", "Cica", "Cycas revoluta", "sago-palm", "Puede causar un fallo del hígado y la muerte.", ["cycas", "palmera sagu", "falsa palmera"]),
  plant("grave", "Adelfa", "Nerium oleander", "oleander", "Afecta al corazón y puede causar la muerte.", ["baladre", "laurel de flor"]),
  plant("grave", "Azalea y rododendro", "Rhododendron", "azalea", "Puede causar vómitos, debilidad y un fallo del corazón."),
  plant("grave", "Lirio de los valles", "Convallaria majalis", "lily-valley", "Altera el corazón y puede causar convulsiones o coma.", ["muguete", "convalaria"]),
  plant("grave", "Ciclamen", "Cyclamen", "cyclamen", "Puede causar babeo, vómitos y diarrea. Comer mucho tubérculo puede ser mortal.", ["violeta persa"]),
  plant("grave", "Narciso", "Narcissus", "daffodil", "Puede causar vómitos y diarrea. En grandes cantidades, convulsiones y problemas de corazón. El bulbo es lo peor.", ["junquillo"]),
  plant("toxica", "Poto", "Epipremnum aureum", "golden-pothos", MOUTH, ["potus", "photos", "pothos"], "poto"),
  plant("toxica", "Monstera", "Monstera deliciosa", "swiss-cheese-plant", MOUTH, ["costilla de adan"], "monstera-deliciosa"),
  plant("toxica", "Filodendro", "Philodendron hederaceum", "heartleaf-philodendron", MOUTH, ["philodendron"]),
  plant("toxica", "Espatifilo", "Spathiphyllum", "peace-lily", MOUTH, ["cuna de moises", "lirio de la paz", "flor de la paz", "espatifilio"]),
  plant("toxica", "Diefembaquia", "Dieffenbachia", "dieffenbachia", MOUTH, ["dieffenbachia", "difenbaquia"]),
  plant("toxica", "Anturio", "Anthurium scherzerianum", "flamingo-flower", MOUTH, ["anthurium", "flor de flamenco"]),
  plant("toxica", "Aglaonema", "Aglaonema modestum", "chinese-evergreen", MOUTH, ["aglaonema"]),
  plant("toxica", "Singonio", "Syngonium podophyllum", "arrow-head-vine", MOUTH, ["syngonium", "planta punta de flecha"]),
  plant("toxica", "Caladio", "Caladium", "caladium", MOUTH, ["caladium"]),
  plant("toxica", "Cheflera", "Schefflera", "schefflera", MOUTH, ["schefflera", "arbol paraguas"]),
  plant("toxica", "Lengua de suegra", "Sansevieria trifasciata", "snake-plant", "Puede causar náuseas, vómitos y diarrea.", ["sansevieria", "espada de san jorge", "dracaena trifasciata"], "lengua-de-suegra"),
  plant("toxica", "Planta jade", "Crassula ovata", "jade-plant", "Puede causar vómitos, decaimiento y falta de coordinación.", ["arbol de jade", "planta del dinero", "crassula"], "planta-jade"),
  plant("toxica", "Aloe vera", "Aloe vera", "aloe", "Puede causar vómitos, diarrea y decaimiento.", ["sabila"]),
  plant("toxica", "Drácena y bambú de la suerte", "Dracaena", "dracaena", "Puede causar vómitos, a veces con sangre, babeo y falta de apetito.", ["dracaena", "tronco del brasil", "palo de agua", "lucky bamboo", "drago"]),
  plant("toxica", "Ficus benjamina", "Ficus benjamina", "fig", "Puede irritar la piel, la boca y el estómago.", ["ficus", "arbol benjamin"]),
  plant("toxica", "Flor de Pascua", "Euphorbia pulcherrima", "poinsettia", "Irrita la boca y el estómago, y a veces causa vómitos. Suele ser menos grave de lo que se dice.", ["poinsettia", "ponsetia", "planta de navidad", "pascuero"]),
  plant("toxica", "Kalanchoe", "Kalanchoe", "kalanchoe", "Puede causar vómitos y diarrea y, rara vez, alterar el corazón.", ["calanchoe"]),
  plant("toxica", "Amarilis", "Amaryllis", "amaryllis", "Puede causar vómitos, diarrea, dolor de barriga y temblores.", ["amaryllis"]),
  plant("toxica", "Tulipán", "Tulipa", "tulip", "Puede causar vómitos, diarrea y babeo. El bulbo es lo peor."),
  plant("toxica", "Jacinto", "Hyacinthus orientalis", "hyacinth", "Puede causar vómitos fuertes, diarrea y temblores."),
  plant("toxica", "Hiedra", "Hedera helix", "english-ivy", "Puede causar vómitos, dolor de barriga, babeo y diarrea.", ["hiedra comun"]),
  plant("toxica", "Hortensia", "Hydrangea", "hydrangea", "Puede causar vómitos, diarrea y decaimiento."),
  plant("toxica", "Geranio", "Pelargonium", "geranium", "Puede causar vómitos, falta de apetito e irritación de la piel.", ["pelargonio", "gitanilla"]),
  plant("toxica", "Begonia", "Begonia", "begonia", "Puede causar vómitos y babeo. Lo peor es la parte enterrada."),
  plant("toxica", "Crisantemo", "Chrysanthemum", "chrysanthemum", "Puede causar vómitos, diarrea, babeo y falta de coordinación."),
  plant("toxica", "Clavel", "Dianthus caryophyllus", "carnation", "Suele causar molestias leves de estómago y de piel."),
  plant("toxica", "Gardenia", "Gardenia jasminoides", "gardenia", "Puede causar vómitos o diarrea leves y ronchas."),
  plant("toxica", "Esparraguera", "Asparagus densiflorus", "asparagus-fern", "Puede irritar la piel. Sus bayas pueden causar vómitos y diarrea.", ["helecho esparrago"]),
  plant("toxica", "Tradescantia", "Tradescantia fluminensis", "inch-plant", "Puede irritar la piel.", ["amor de hombre", "tradescancia"]),
  plant("toxica", "Lavanda", "Lavandula angustifolia", "lavender", "Puede causar náuseas, vómitos y falta de apetito.", ["espliego"]),
  plant("toxica", "Menta", "Mentha", "mint", "En grandes cantidades puede causar vómitos y diarrea.", ["hierbabuena"]),
  plant("toxica", "Perejil", "Petroselinum crispum", "parsley", "Solo en grandes cantidades: puede hacer que el sol les dañe la piel."),
  plant("toxica", "Tomatera", "Solanum lycopersicum", "tomato-plant", "Las hojas y los tallos pueden causar problemas serios de estómago y debilidad. El tomate maduro no es tóxico.", ["tomate"]),
  plant("segura", "Planta del dinero", "Plectranthus verticillatus", "swedish-ivy", "Si la llamas así pero tiene tallo grueso y hojas carnosas, es una planta jade, que sí es tóxica.", ["plectranthus", "hiedra sueca"], "planta-del-dinero"),
  plant("segura", "Pachira", "Pachira aquatica", "money-tree", "Aun así, puede causar náuseas o vómitos si la comen.", ["arbol del dinero", "castano de guinea"], "pachira-acuatica"),
  plant("segura", "Calatea", "Calathea y Goeppertia", "calathea", "", ["calathea", "maranta"], "calatea-zebra"),
  plant("segura", "Aspidistra o pilistra", "Aspidistra elatior", "cast-iron-plant", "", ["pilistra"], "aspidistra-pilistra"),
  plant("segura", "Cinta", "Chlorophytum comosum", "spider-plant", "", ["malamadre", "lazo de amor", "clorofito"]),
  plant("segura", "Helecho de Boston", "Nephrolepis exaltata", "boston-fern", "", ["helecho"]),
  plant("segura", "Palmera de salón", "Chamaedorea elegans", "parlor-palm", "", ["camedorea", "palmera"]),
  plant("segura", "Areca", "Dypsis lutescens", "areca-palm", "", ["palmera areca", "palmera"]),
  plant("segura", "Kentia", "Howea forsteriana", "kentia-palm", "", ["palmera kentia", "palmera"]),
  plant("segura", "Orquídea Phalaenopsis", "Phalaenopsis", "phalaenopsis-orchid", "", ["orquidea mariposa"]),
  plant("segura", "Violeta africana", "Saintpaulia", "african-violet"),
  plant("segura", "Fitonia", "Fittonia", "nerve-plant", "", ["fittonia", "planta mosaico"]),
  plant("segura", "Peperomia", "Peperomia obtusifolia", "baby-rubber-plant"),
  plant("segura", "Peperomia sandía", "Peperomia argyreia", "watermelon-peperomia"),
  plant("segura", "Haworthia", "Haworthia", "haworthia"),
  plant("segura", "Echeveria", "Echeveria elegans", "hens-and-chickens", "", ["rosa de alabastro", "suculenta"]),
  plant("segura", "Cactus de Navidad", "Schlumbergera", "christmas-cactus", "", ["cactus de pascua", "santa teresita"]),
  plant("segura", "Rosal", "Rosa", "rose", "Cuidado con las espinas.", ["rosa"]),
  plant("segura", "Gerbera", "Gerbera jamesonii", "gerber-daisy"),
  plant("segura", "Girasol", "Helianthus", "sunflower"),
  plant("segura", "Petunia", "Petunia", "petunia"),
  plant("segura", "Hibisco", "Hibiscus syriacus", "hibiscus", "", ["rosa de siria"]),
  plant("segura", "Jazmín", "Jasminum", "jasmine"),
  plant("segura", "Romero", "Salvia rosmarinus", "rosemary"),
  plant("segura", "Albahaca", "Ocimum basilicum", "basil"),
  plant("segura", "Bambú de jardín", "Phyllostachys aurea", "bamboo", "No lo confundas con el bambú de la suerte, que es una drácena y sí es tóxico."),
];

export const toxicLevels = [
  { id: "grave", title: "Muy peligrosas", label: "Muy peligrosa" },
  { id: "toxica", title: "Tóxicas", label: "Tóxica" },
  { id: "segura", title: "No tóxicas", label: "No tóxica" },
];

export const aspcaUrl = (slug) => `https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants/${slug}`;

const normalized = (value) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
export const searchToxicPlants = (query) => {
  const wanted = normalized(query);
  return wanted ? toxicPlants.filter((item) => normalized([item.name, item.scientific, ...item.aliases].join(" ")).includes(wanted)) : toxicPlants;
};

export const petToxicity = {
  path: "/plantas-toxicas-gatos-perros",
  title: "Plantas tóxicas para gatos y perros: buscador y lista",
  description: "Busca tu planta y mira si es tóxica para gatos y perros, qué síntomas puede causar y qué hacer si se la ha comido. Gratis y con fuentes.",
  heading: "¿Es tóxica para mi gato o mi perro?",
  lead: "Escribe el nombre de tu planta y mira si es peligrosa para tu mascota.",
  emergency: {
    title: "Si ya se la ha comido",
    steps: [
      "Llama a tu veterinario o a unas urgencias veterinarias, aunque todavía no tenga síntomas.",
      "Quítale con cuidado los restos de la boca y aleja la planta.",
      "No le hagas vomitar ni le des remedios si no te lo indica el veterinario.",
      "Lleva una foto o un trozo de la planta y di cuánto ha comido y cuándo.",
    ],
    note: "Si es un gato y ha tocado una azucena o un lirio (Lilium) o un lirio de día (Hemerocallis), ve de inmediato: cada hora cuenta.",
  },
  faqs: [
    ["¿Qué planta es la más peligrosa para los gatos?", "Los lirios y azucenas (Lilium) y los lirios de día (Hemerocallis) están entre las peores. Toda la planta es tóxica, incluidos el polen y el agua del jarrón, y puede causar un fallo de riñón mortal en menos de tres días. Si tienes gato, lo mejor es no tenerlos en casa."],
    ["¿La flor de Pascua es tóxica para gatos y perros?", "Sí, aunque suele ser menos grave de lo que se dice. Irrita la boca y el estómago, y a veces causa vómitos."],
    ["¿Qué plantas de interior puedo tener con gatos o perros?", "Entre las no tóxicas están la calatea, la cinta, la aspidistra, la areca, la kentia, el helecho de Boston, la fitonia y la orquídea Phalaenopsis."],
    ["¿Una planta no tóxica es segura del todo?", "Comer muchas hojas de cualquier planta puede causar vómitos o diarrea. También pueden hacer daño las espinas, el abono o los insecticidas. Mejor que no la mordisqueen."],
    ["¿Y si mi planta no aparece?", "Que no esté en esta lista no quiere decir que sea segura. Identifícala con una foto y pregunta a tu veterinario."],
  ],
  sources: [
    ["ASPCA: lista de plantas tóxicas y no tóxicas", "https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants"],
    ["FDA: los lirios son muy peligrosos para los gatos", "https://www.fda.gov/animal-veterinary/animal-health-literacy/lovely-lilies-and-curious-cats-dangerous-combination"],
  ],
};

export const petToxicitySchema = () => [
  { "@type": "FAQPage", mainEntity: petToxicity.faqs.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) },
];
