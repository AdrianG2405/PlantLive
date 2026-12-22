import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createCareProfile, findPlantPhoto, seasonalCareDays, userDataApi } from "../services/plantliveApi";
import { trackEvent } from "../utils/analytics";
import { addDaysIso, isoDate } from "../utils/dates";

const datePlusFrom = (value, days) => {
  const interval = Number(days);
  if (!value || !Number.isFinite(interval) || interval <= 0) return null;
  return addDaysIso(value, interval);
};
const datePlus = (days) => datePlusFrom(isoDate(), days);

const adjustedWaterDays = (plant, date = new Date(), weatherAdjustment = 0) => Math.max(1,
  seasonalCareDays(plant, "riego", date) + Number(plant.wateringAdjustmentDays || 0) + weatherAdjustment);

const cacheKey = (userId) => `plantlive-garden-${userId}`;
const readCache = (userId) => {
  try { return JSON.parse(localStorage.getItem(cacheKey(userId))) || []; } catch { return []; }
};
const writeCache = (userId, plants) => {
  try {
    // Las fotos incrustadas ocupan demasiado para el almacenamiento del navegador.
    localStorage.setItem(cacheKey(userId), JSON.stringify(plants, (_, value) =>
      typeof value === "string" && value.startsWith("data:image") ? undefined : value));
  } catch { /* Sin espacio: la app sigue funcionando con conexión. */ }
};

export function usePlants(user, notify) {
  const [plants, setPlants] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null);
  const [offline, setOffline] = useState(false);
  const [settings, setSettings] = useState(null);
  const userId = user?.id ?? null;
  const loadingPlants = Boolean(userId) && loadedFor !== userId;
  const pending = useRef(new Map());
  const chains = useRef(new Map());

  // Los cambios de una misma planta se envían en orden para que no se pisen.
  const send = useCallback((serverId, values) => {
    const previous = chains.current.get(serverId) || Promise.resolve();
    const next = previous.catch(() => {}).then(() => userDataApi.updatePlant(serverId, values));
    chains.current.set(serverId, next);
    return next;
  }, []);
  const flush = useCallback((serverId) => {
    const entry = pending.current.get(serverId);
    if (!entry) return;
    window.clearTimeout(entry.timer);
    pending.current.delete(serverId);
    send(serverId, entry.values).catch((error) => notify(error.message));
  }, [notify, send]);
  // Al escribir se agrupan las pulsaciones en un único guardado.
  const queue = useCallback((serverId, values) => {
    const entry = pending.current.get(serverId);
    if (entry) window.clearTimeout(entry.timer);
    pending.current.set(serverId, {
      values: { ...entry?.values, ...values },
      timer: window.setTimeout(() => flush(serverId), 600),
    });
  }, [flush]);
  useEffect(() => {
    const flushAll = () => { if (document.visibilityState === "hidden") [...pending.current.keys()].forEach(flush); };
    document.addEventListener("visibilitychange", flushAll);
    return () => document.removeEventListener("visibilitychange", flushAll);
  }, [flush]);
  const [weatherAdjustment, setWeatherAdjustment] = useState(0);
  const [weatherSummary, setWeatherSummary] = useState(null);

  useEffect(() => {
    if (!userId) { setSettings(null); return undefined; }
    let current = true;
    userDataApi.settings().then((value) => { if (current) setSettings(value); }).catch(() => {});
    const update = (event) => setSettings(event.detail);
    window.addEventListener("plantlive:settings", update);
    return () => { current = false; window.removeEventListener("plantlive:settings", update); };
  }, [userId]);

  const { weatherEnabled, weatherLatitude, weatherLongitude } = settings || {};
  useEffect(() => {
    if (!weatherEnabled || !weatherLatitude || !weatherLongitude) { setWeatherAdjustment(0); setWeatherSummary(null); return; }
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${weatherLatitude}&longitude=${weatherLongitude}&current=temperature_2m,precipitation&timezone=auto`).then(async (response) => {
      const current = (await response.json()).current;
      const adjustment = current.temperature_2m >= 30 ? -2 : current.temperature_2m <= 12 ? 2 : current.precipitation >= 5 ? 1 : 0;
      setWeatherAdjustment(adjustment);
      setWeatherSummary({ temperature: current.temperature_2m, precipitation: current.precipitation, adjustment });
    }).catch(() => {});
  }, [weatherEnabled, weatherLatitude, weatherLongitude]);

  useEffect(() => {
    setOffline(false);
    if (!userId) { setPlants([]); setLoadedFor(null); return undefined; }
    let current = true;
    const load = () => userDataApi.plants().then((items) => {
      if (!current) return;
      setPlants(items);
      setOffline(false);
      setLoadedFor(userId);
      items.filter((plant) => !plant.imagen && plant.nombreCientifico).forEach(async (plant) => {
        const imagen = await findPlantPhoto(plant.nombreCientifico).catch(() => null);
        if (!imagen || !current) return;
        setPlants((list) => list.map((item) => item.serverId === plant.serverId ? { ...item, imagen } : item));
        send(plant.serverId, { imagen }).catch(() => {});
      });
    }).catch((error) => {
      if (!current) return;
      if (error.status === 0) { setPlants(readCache(userId)); setOffline(true); }
      else notify(error.message);
      setLoadedFor(userId);
    });
    load();
    window.addEventListener("online", load);
    return () => { current = false; window.removeEventListener("online", load); };
  }, [userId, notify, send]);

  useEffect(() => {
    if (userId && loadedFor === userId && !offline) writeCache(userId, plants);
  }, [plants, userId, loadedFor, offline]);

  const addPlant = async (plant) => {
    if (!user) throw new Error("Inicia sesión para guardar plantas");
    const imagen = plant.imagen || await findPlantPhoto(plant.nombreCientifico).catch(() => null);
    const item = {
      ...plant,
      collectionStatus: plant.collectionStatus || "active",
      imagen,
      instanceId: globalThis.crypto?.randomUUID?.() || `plant-${Date.now()}`,
      nickname: plant.nombreComun,
      nextWater: plant.collectionStatus && plant.collectionStatus !== "active" ? null : datePlus(adjustedWaterDays(plant, new Date(), weatherAdjustment)),
      nextFeed: plant.collectionStatus && plant.collectionStatus !== "active" ? null : datePlus(seasonalCareDays(plant, "abono")),
      notes: "",
    };
    const saved = await userDataApi.addPlant(item);
    setPlants((current) => [saved, ...current]);
    trackEvent("plant_added", { collection_status: item.collectionStatus || "active" });
    if ((!item.collectionStatus || item.collectionStatus === "active") && !plants.some((current) => !current.collectionStatus || current.collectionStatus === "active")) {
      trackEvent("first_plant_added");
    }
    return saved;
  };
  const updatePlant = (id, values) => {
    const plant = plants.find((item) => item.instanceId === id);
    if (!plant) return;
    setPlants((current) => current.map((item) => item.instanceId === id ? { ...item, ...values } : item));
    queue(plant.serverId, values);
  };
  const removePlant = (id) => {
    const plant = plants.find((item) => item.instanceId === id);
    if (!plant) return;
    window.clearTimeout(pending.current.get(plant.serverId)?.timer);
    pending.current.delete(plant.serverId);
    setPlants((current) => current.filter((item) => item.instanceId !== id));
    userDataApi.removePlant(plant.serverId).catch((error) => {
      setPlants((current) => [plant, ...current]);
      notify(error.message);
    });
  };
  const refreshPlantCare = async (id, conditions = {}) => {
    const plant = plants.find((item) => item.instanceId === id);
    if (!plant) throw new Error("Planta no encontrada");
    const refreshed = await createCareProfile(plant, {
      ubicacionEnCasa: conditions.homeLocation ?? plant.homeLocation,
      tamanoMaceta: conditions.potSize ?? plant.potSize,
      sustratoActual: conditions.currentSubstrate ?? plant.currentSubstrate,
      exposicion: conditions.exposure ?? plant.exposure,
      ultimoTrasplante: conditions.lastRepot ?? plant.lastRepot,
    });
    const values = {
      ...refreshed,
      ...conditions,
      instanceId: plant.instanceId,
      nickname: plant.nickname,
      nextWater: datePlus(adjustedWaterDays({ ...refreshed, wateringAdjustmentDays: plant.wateringAdjustmentDays }, new Date(), weatherAdjustment)),
      nextFeed: datePlus(seasonalCareDays(refreshed, "abono")),
    };
    flush(plant.serverId);
    const saved = await send(plant.serverId, values);
    setPlants((current) => current.map((item) => item.instanceId === id ? saved : item));
    return saved;
  };
  const upcoming = useMemo(() => plants.filter((plant) => !plant.collectionStatus || plant.collectionStatus === "active").flatMap((plant) => [
    { id: `${plant.instanceId}-water`, plantInstanceId: plant.instanceId, kind: "water", date: plant.nextWater, icon: "💧", action: "Revisar riego", plant: plant.nickname || plant.nombreComun },
    ...(seasonalCareDays(plant, "abono") > 0 ? [
      { id: `${plant.instanceId}-feed`, plantInstanceId: plant.instanceId, kind: "feed", date: plant.nextFeed, icon: "🧪", action: "Abonar / fertilizar", plant: plant.nickname || plant.nombreComun },
    ] : []),
  ]).filter((item) => item.date).sort((a, b) => a.date.localeCompare(b.date)), [plants]);
  const completeWatering = async (event, moistureFeedback = "right") => {
    const plant = plants.find((item) => item.instanceId === event.plantInstanceId);
    if (!plant || !event.date) return;
    const completedWaterings = [...new Set([...(plant.completedWaterings || []), event.date])].sort();
    const previousAdjustment = Number(plant.wateringAdjustmentDays || 0);
    const adjustmentChange = moistureFeedback === "wet" ? 1 : moistureFeedback === "dry" ? -1 : 0;
    const wateringAdjustmentDays = Math.max(-4, Math.min(5, previousAdjustment + adjustmentChange));
    const values = {
      completedWaterings,
      wateringAdjustmentDays,
      wateringFeedback: [...(plant.wateringFeedback || []), { date: event.date, moisture: moistureFeedback, adjustmentDays: wateringAdjustmentDays }].slice(-20),
      nextWater: datePlusFrom(event.date, adjustedWaterDays({ ...plant, wateringAdjustmentDays }, new Date(`${event.date}T12:00:00`), weatherAdjustment)),
    };
    setPlants((current) => current.map((item) => item.instanceId === plant.instanceId ? { ...item, ...values } : item));
    flush(plant.serverId);
    try {
      await Promise.all([
        send(plant.serverId, values),
        userDataApi.addCare(plant.serverId, { type: "water", notes: `Riego ${event.date}; sustrato ${moistureFeedback}` }),
      ]);
    } catch (error) {
      // Si no se guardó, la planta vuelve a aparecer como pendiente.
      setPlants((current) => current.map((item) => item.instanceId === plant.instanceId ? { ...item, ...Object.fromEntries(Object.keys(values).map((key) => [key, plant[key]])) } : item));
      notify(error.message);
      throw error;
    }
  };
  const waterPlants = async (ids) => {
    const date = isoDate();
    const results = await Promise.allSettled(ids.map((plantInstanceId) => completeWatering({ plantInstanceId, date })));
    const failed = results.find((result) => result.status === "rejected");
    if (failed) throw failed.reason;
  };
  const markDone = (event) => {
    const plant = plants.find((item) => item.instanceId === event.plantInstanceId);
    if (!plant) return;
    if (event.kind === "water") { completeWatering({ plantInstanceId: plant.instanceId, date: isoDate() }).catch(() => {}); return; }
    updatePlant(plant.instanceId, { nextFeed: datePlus(seasonalCareDays(plant, "abono")) });
    userDataApi.addCare(plant.serverId, { type: "fertilize" }).catch((error) => notify(error.message));
  };
  return { plants, upcoming, loadingPlants, offline, settings, waterPlants, weatherSummary, addPlant, updatePlant, refreshPlantCare, removePlant, markDone, completeWatering };
}
