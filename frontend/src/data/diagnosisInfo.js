// Textos públicos de la página de diagnóstico; los usan la web, los datos para buscadores y la versión estática.
export const diagnosisInfo = {
  title: "¿Qué le pasa a mi planta? Diagnóstico gratis por foto",
  description: "Sube una foto y descubre qué le puede pasar a tu planta: hojas amarillas, manchas, exceso de riego o plagas. Gratis y sin crear una cuenta.",
  heading: ["¿Qué le pasa a mi planta?", "Descúbrelo con una foto."],
  lead: "Sube una foto y PlantLive te dice qué planta puede ser, qué problema es más probable y qué hacer primero. Gratis y sin crear una cuenta.",
  table: {
    title: "Problemas que puedes consultar con una foto",
    headers: ["Lo que ves", "Lo que puede ser", "Más ayuda"],
    rows: [
      ["Hojas amarillas", "Exceso de riego, poca luz o una hoja vieja", { label: "Hojas amarillas", to: "/blog/hojas-amarillas-plantas" }],
      ["Hojas caídas y tierra mojada", "Raíces dañadas por demasiada agua", { label: "Exceso de riego", to: "/blog/exceso-riego-plantas" }],
      ["Puntas o bordes marrones", "Riego irregular, sales o aire seco", { label: "Puntas marrones", to: "/blog/puntas-marrones-hojas" }],
      ["Bolitas blancas como algodón", "Cochinilla", { label: "Cochinilla", to: "/blog/cochinilla-plantas" }],
      ["Puntitos claros y telarañas finas", "Araña roja", { label: "Araña roja", to: "/blog/arana-roja-plantas" }],
    ],
  },
  sections: [
    ["Cómo funciona", "Sube entre una y cuatro fotos. Si quieres, cuenta desde cuándo le pasa, cada cuánto la riegas y dónde la tienes. Después pulsa el botón de analizar.", "Recibirás una orientación por partes: qué planta parece, qué se ve en la foto, cuál es la causa más probable, qué hacer ahora y qué vigilar los próximos días."],
    ["Cómo hacer la foto para acertar más", "Haz una foto de la planta entera y otra de cerca de la zona dañada, con luz natural y sin filtros. Si sospechas de una plaga, fotografía también el envés de las hojas y las uniones con el tallo.", "Incluye la tierra y la maceta. Muchas veces el problema está en el riego, y eso no se ve en una hoja suelta."],
    ["Hasta dónde llega el diagnóstico", "Una foto no enseña las raíces ni la humedad de la tierra, y problemas distintos pueden parecerse mucho. Por eso el resultado es una orientación y puede equivocarse.", "Antes de actuar, toca la tierra y mira el envés de las hojas. Cambia una sola cosa cada vez y no apliques ningún producto si no tienes clara la causa."],
  ],
  faqs: [
    ["¿Es gratis saber qué le pasa a mi planta?", "Sí. Puedes analizar fotos gratis y sin crear una cuenta, con un límite de consultas al día. Con una cuenta gratuita, además, guardas los resultados."],
    ["¿Tengo que descargar una aplicación?", "No. Funciona desde el navegador del móvil o del ordenador."],
    ["¿Y si no sé qué planta tengo?", "No importa. PlantLive intenta reconocer la especie a partir de la misma foto."],
    ["¿Es fiable el diagnóstico por foto?", "Sirve como orientación. Acierta más con fotos claras y si cuentas cómo la riegas, pero no sustituye a que un profesional vea la planta."],
    ["¿Qué pasa con mis fotos?", "Para analizarlas se envían a Google Gemini y Pl@ntNet, siempre con tu permiso. PlantLive no guarda en su servidor las fotos del diagnóstico."],
  ],
};

export const diagnosisSchema = (site) => [
  { "@type": "WebApplication", name: "Diagnóstico de plantas de PlantLive", url: `${site}/diagnostico`, description: diagnosisInfo.description, applicationCategory: "LifestyleApplication", operatingSystem: "Web", offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" }, inLanguage: "es" },
  { "@type": "FAQPage", mainEntity: diagnosisInfo.faqs.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) },
];
