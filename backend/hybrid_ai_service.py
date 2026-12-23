import http.client
import json
import logging
import os
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

PLANT_ID_URL = "https://plant.id/api/v3"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models"
DEFAULT_FALLBACK_MODELS = "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3-flash-preview"
MODEL_TIMEOUT_SECONDS = 30
logger = logging.getLogger("plantlive")


class ExternalApiError(RuntimeError):
    """Fallo de un proveedor externo; status es 0 si no hubo respuesta."""

    def __init__(self, message: str, status: int = 0):
        super().__init__(message)
        self.status = status


def advanced_ai_configured() -> bool:
    # Gemini performs the complete visual diagnosis. Plant.id only enriches it
    # and must not prevent photo-only diagnosis when that provider is unavailable.
    return gemini_configured()

def gemini_configured() -> bool:
    return bool(os.getenv("GEMINI_API_KEY"))


def buscar_plantas_avanzado(consulta: str) -> list[dict]:
    prompt = f"""Actúa como responsable del catálogo de un vivero español.
El usuario busca: {consulta!r}

Devuelve primero las plantas de interior y variedades comerciales que una persona
encontraría normalmente en viveros y tiendas, no especies silvestres raras. Si la
consulta es un grupo (calatea, ficus, orquídea, cactus, helecho, etc.), incluye de
8 a 16 especies o cultivares populares. Si es una planta concreta, ponla primero
y añade como máximo 5 coincidencias comerciales cercanas. Reconoce nombres comunes,
sinónimos botánicos, errores ortográficos y nombres antiguos. No inventes taxones.

Devuelve exclusivamente un array JSON. Cada objeto tendrá: nombreComun,
nombreCientifico, categoria (interior, exterior o ambas) y descripcion. En los
cultivares conserva el cultivar entre comillas simples. Ordena por popularidad en
viveros españoles y utilidad para la búsqueda, nunca por observaciones silvestres."""
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "maxOutputTokens": 1800,
            "responseMimeType": "application/json",
            "thinkingConfig": {"thinkingLevel": "minimal"},
        },
    }
    response = _gemini_generate(payload, 40)
    candidates = response.get("candidates", [])
    parts = candidates[0].get("content", {}).get("parts", []) if candidates else []
    text = "".join(part.get("text", "") for part in parts).strip()
    try:
        result = json.loads(text)
    except json.JSONDecodeError as error:
        raise RuntimeError("Gemini no devolvió un catálogo válido") from error
    valid = [item for item in result if isinstance(item, dict) and item.get("nombreCientifico") and item.get("nombreComun")]
    if not valid:
        raise RuntimeError("No se encontraron plantas comerciales para esa búsqueda")
    return valid[:16]


def _post_json(url: str, payload: dict, headers: dict, timeout: int = 75) -> dict:
    request = urllib.request.Request(
        url, data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", **headers}, method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise ExternalApiError(f"API externa respondió {error.code}: {detail[:300]}", error.code) from error
    except (OSError, http.client.HTTPException) as error:
        # Incluye URLError, los tiempos de espera y las conexiones cortadas a medias.
        raise ExternalApiError("No se pudo conectar con el análisis avanzado") from error


def _gemini_models() -> list[str]:
    """Modelo principal y reservas, sin repetidos. Cada uno se satura por separado."""
    main = os.getenv("GEMINI_MODEL", "").strip() or "gemini-3.6-flash"
    reserves = os.getenv("GEMINI_FALLBACK_MODEL", DEFAULT_FALLBACK_MODELS).split(",")
    return list(dict.fromkeys(name.strip() for name in [main, *reserves] if name.strip()))


def _gemini_generate(payload: dict, timeout: int) -> dict:
    """Llama a Gemini; si está saturado, recorre los modelos de reserva hasta agotar el tiempo."""
    models = _gemini_models()
    main_model = models[0]
    headers = {"x-goog-api-key": os.environ["GEMINI_API_KEY"]}
    deadline = time.monotonic() + timeout
    last_error = None
    for round_number in range(3):
        for name in list(models):
            remaining = deadline - time.monotonic()
            if last_error and remaining < 5:
                raise last_error
            try:
                # Un modelo que no contesta no puede gastar el tiempo de los demás.
                return _post_json(
                    f"{GEMINI_URL}/{name}:generateContent", payload, headers,
                    max(5, int(min(remaining, MODEL_TIMEOUT_SECONDS))),
                )
            except ExternalApiError as error:
                last_error = error
                if error.status not in {0, 429, 500, 502, 503, 504}:
                    # Una clave o petición incorrecta no se arregla repitiendo, pero un modelo
                    # retirado o una reserva incompatible no debe impedir usar los demás.
                    if name == main_model and error.status != 404:
                        raise
                    models.remove(name)
                logger.warning("Gemini (%s) no disponible [%s]", name, error.status)
        pause = 3 * (round_number + 1)
        if not models or round_number == 2 or deadline - time.monotonic() < pause + 5:
            break
        time.sleep(pause)
    raise last_error


def _plant_id_analysis(images_base64: list[str]) -> dict:
    headers = {"Api-Key": os.environ["PLANT_ID_API_KEY"]}
    common = {"images": images_base64, "similar_images": False}
    # Both endpoints are independent. Sequential calls could previously consume
    # 150 seconds and outlive the frontend request timeout.
    timeout = max(3, min(int(os.getenv("PLANT_ID_TIMEOUT_SECONDS", "10")), 20))
    with ThreadPoolExecutor(max_workers=2) as executor:
        identification_future = executor.submit(
            _post_json, f"{PLANT_ID_URL}/identification",
            {**common, "classification_level": "species"}, headers, timeout,
        )
        health_future = executor.submit(
            _post_json, f"{PLANT_ID_URL}/health_assessment", common, headers, timeout,
        )
        identification = identification_future.result()
        health = health_future.result()
    return {"identification": identification, "health": health}


def _compact_plant_id(raw: dict) -> dict:
    identification = raw.get("identification", {}).get("result", {})
    health = raw.get("health", {}).get("result", {})
    return {
        "is_plant": identification.get("is_plant"),
        "species_candidates": [
            {"name": item.get("name"), "probability": item.get("probability")}
            for item in identification.get("classification", {}).get("suggestions", [])[:3]
        ],
        "is_healthy": health.get("is_healthy"),
        "condition_candidates": [
            {
                "name": item.get("name"),
                "probability": item.get("probability"),
                "description": item.get("details", {}).get("description"),
            }
            for item in health.get("disease", {}).get("suggestions", [])[:4]
        ],
    }


def _gemini_diagnosis(images_base64: list[str], context: dict, planta: str | None, sintomas: str | None) -> str:
    prompt = f"""Eres PlantLive, especialista prudente en botánica.
Analiza la foto junto con el clasificador especializado Plant.id.
Planta indicada: {planta or "ninguna"}
Contexto: {sintomas or "ninguno"}
Plant.id: {json.dumps(context, ensure_ascii=False)}

Contrasta las probabilidades con lo visible; no las trates como certezas.
Tu tarea tiene dos partes obligatorias: identificar la planta y evaluar su estado.
Aunque parezca sana, completa el diagnóstico indicando que no observas señales claras
de enfermedad y ofrece cuidados preventivos. No inventes plagas ni enfermedades.

Responde en español, entre 140 y 260 palabras, en texto plano, sin Markdown ni asteriscos.
Escribe siempre estas cinco secciones, en este orden y sin omitir ninguna:
IDENTIFICACIÓN:
LO QUE VEO:
CAUSA MÁS PROBABLE:
QUÉ HACER AHORA:
QUÉ VIGILAR:

En IDENTIFICACIÓN usa exactamente una sola línea con este formato:
IDENTIFICACIÓN: Nombre común (Nombre científico). Confianza: alta, media o baja.
En LO QUE VEO describe el estado visual, señales sanas y síntomas observables.
En CAUSA MÁS PROBABLE indica la causa o, si está sana, que no hay una afección evidente.
En QUÉ HACER AHORA incluye un máximo de 3 acciones concretas.
En QUÉ VIGILAR explica qué cambios justificarían actuar o pedir otra fotografía."""
    payload = {
        "contents": [{"role": "user", "parts": [
            *[{"inlineData": {"mimeType": "image/jpeg", "data": image}} for image in images_base64],
            {"text": prompt},
        ]}],
        "generationConfig": {
            "maxOutputTokens": 1200,
            "thinkingConfig": {"thinkingLevel": "minimal"},
        },
    }
    response = _gemini_generate(payload, 90)
    candidates = response.get("candidates", [])
    parts = candidates[0].get("content", {}).get("parts", []) if candidates else []
    text = "".join(part.get("text", "") for part in parts).strip()
    if not text:
        raise RuntimeError("Gemini no devolvió un diagnóstico")
    return text.replace("**", "").strip()

def crear_ficha_avanzada(nombre_cientifico: str, nombre_comun: str | None = None, contexto: dict | None = None, imagenes: list[str] | None = None) -> dict:
    prompt = f"""Prepara una ficha hortícola prudente y específica para:
Nombre científico: {nombre_cientifico}
Nombre común: {nombre_comun or "no indicado"}
Condiciones del ejemplar: {json.dumps(contexto or {}, ensure_ascii=False)}

Devuelve exclusivamente un objeto JSON válido, sin markdown. Usa estas claves:
nombreComun, nombreCientifico, categoria, descripcion, luz, ubicacion, sustrato,
riegoPrimaveraDias, riegoVeranoDias, riegoOtonoDias, riegoInviernoDias,
riegoIndicador, abonoPrimaveraDias, abonoVeranoDias, abonoOtonoDias,
abonoInviernoDias, abonoIndicador, fertilizante, humedad, temperatura, toxicidad,
confianzaCuidados ("alta", "media" o "baja"), advertencias.

Los intervalos deben ser enteros realistas para esa especie en maceta y representan
cuándo revisar el sustrato, no un riego automático. Distingue estaciones del
hemisferio norte. Ajusta la recomendación usando ubicación, maceta, sustrato y
último trasplante si se han indicado. Para especies que necesitan revisión diaria
puedes usar 1. En los campos de abono usa 0 cuando no se deba abonar durante esa
estación. abonoIndicador debe explicar la dosis, si se aplica con el sustrato húmedo
y cuándo suspenderlo. No inventes precisión: riegoIndicador debe explicar qué
humedad, peso de maceta o señal comprobar antes de regar."""
    image_parts = []
    for image in (imagenes or [])[:2]:
        if isinstance(image, str):
            image_parts.append({"inlineData": {"mimeType": "image/jpeg", "data": image.split(",", 1)[-1]}})
    payload = {
        "contents": [{"role": "user", "parts": [*image_parts, {"text": prompt}]}],
        "generationConfig": {
            "maxOutputTokens": 1800,
            "responseMimeType": "application/json",
            "thinkingConfig": {"thinkingLevel": "minimal"},
        },
    }
    response = _gemini_generate(payload, 60)
    candidates = response.get("candidates", [])
    parts = candidates[0].get("content", {}).get("parts", []) if candidates else []
    text = "".join(part.get("text", "") for part in parts).strip()
    try:
        result = json.loads(text)
    except json.JSONDecodeError as error:
        raise RuntimeError("Gemini no devolvió una ficha de cuidados válida") from error
    required = {
        "nombreComun", "nombreCientifico", "sustrato", "riegoVeranoDias",
        "riegoInviernoDias", "riegoIndicador", "fertilizante",
        "abonoPrimaveraDias", "abonoVeranoDias", "abonoOtonoDias",
        "abonoInviernoDias", "abonoIndicador",
        "confianzaCuidados", "advertencias",
    }
    if not isinstance(result, dict) or not required.issubset(result):
        raise RuntimeError("La ficha de cuidados está incompleta")
    return result

def preguntar_avanzado(
    pregunta: str,
    planta: str | None = None,
    contexto: str | None = None,
    historial: list[dict] | None = None,
    imagen: str | None = None,
) -> str:
    previous = [
        {
            "role": "model" if item.get("role") == "assistant" else "user",
            "parts": [{"text": str(item.get("content", ""))[:1200]}],
        }
        for item in (historial or [])[-6:]
        if item.get("content")
    ]
    prompt = f"""Eres el asistente botánico de PlantLive.
Planta seleccionada: {planta or "ninguna"}
Contexto aportado: {contexto or "ninguno"}
Pregunta: {pregunta}

Responde en español, sin Markdown ni asteriscos, con un máximo de 180 palabras.
Da primero una respuesta directa y después pasos concretos. Adapta la recomendación
a la especie y distingue entre cultivo en agua, tierra y semihidroponía cuando sea
relevante. Si faltan datos decisivos, pide solo uno o dos. No inventes certezas ni
diagnostiques enfermedades sin evidencia. Advierte sobre toxicidad o riesgos cuando
proceda."""
    current_parts = ([{"inlineData": {"mimeType": "image/jpeg", "data": imagen}}] if imagen else []) + [{"text": prompt}]
    payload = {
        "contents": [*previous, {"role": "user", "parts": current_parts}],
        "generationConfig": {
            "maxOutputTokens": 900,
            "thinkingConfig": {"thinkingLevel": "minimal"},
        },
    }
    response = _gemini_generate(payload, 60)
    candidates = response.get("candidates", [])
    parts = candidates[0].get("content", {}).get("parts", []) if candidates else []
    text = "".join(part.get("text", "") for part in parts).strip()
    if not text:
        raise RuntimeError("Gemini no devolvió una respuesta")
    return text.replace("**", "").strip()


def diagnosticar_avanzado(images_base64: list[str], planta: str | None, sintomas: str | None) -> str:
    try:
        context = (
            _compact_plant_id(_plant_id_analysis(images_base64))
            if os.getenv("PLANT_ID_API_KEY")
            else {"plant_id_unavailable": True}
        )
    except Exception as error:
        context = {
            "plant_id_unavailable": True,
            "note": "Identifica y diagnostica directamente a partir de las fotografías.",
            "reason": type(error).__name__,
        }
    return _gemini_diagnosis(images_base64, context, planta, sintomas)
