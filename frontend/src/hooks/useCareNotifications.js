import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { userDataApi } from "../services/plantliveApi";
import { trackEvent } from "../utils/analytics";
import { isoDate } from "../utils/dates";
import { buildDailyReminders } from "../utils/reminders";

const toUint8Array = (value) => {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
};

const isAppleMobile = () => {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
};

const isStandalone = () => typeof window !== "undefined"
  && (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true);

const cancelCareNotifications = async () => {
  const { notifications } = await LocalNotifications.getPending();
  const ours = notifications.filter((item) => item.extra?.source === "plantlive-care");
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(({ id }) => ({ id })) });
};

export function useCareNotifications(upcoming, enabled, { ready = true, settings = null, onOpen } = {}) {
  const native = Capacitor.isNativePlatform();
  const supported = native || (typeof window !== "undefined" && "Notification" in window);
  const [permission, setPermission] = useState(native ? "prompt" : supported ? window.Notification.permission : "unsupported");
  const [subscriptionStatus, setSubscriptionStatus] = useState("idle");

  useEffect(() => {
    if (!native) return;
    LocalNotifications.checkPermissions().then(({ display }) => {
      setPermission(display === "granted" ? "granted" : display === "denied" ? "denied" : "prompt");
    }).catch(() => setPermission("prompt"));
  }, [native]);

  const showNotification = useCallback(async (title, options) => {
    try {
      if (native) {
        await LocalNotifications.schedule({ notifications: [{
          id: Math.floor(Date.now() % 2147483647), title, body: options?.body || "",
          schedule: { at: new Date(Date.now() + 1000) }, extra: { source: "plantlive-care" },
        }] });
        return true;
      }
      // Mobile Safari only supports displaying notifications through a service worker.
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration?.showNotification) {
          await registration.showNotification(title, options);
          return true;
        }
      }
      new window.Notification(title, options);
      return true;
    } catch {
      return false;
    }
  }, [native]);

  const wanted = settings?.pushNotifications !== false;
  const hour = settings?.reminderHour ?? 9, minute = settings?.reminderMinute ?? 0;
  const run = useRef(0);
  const scheduleNativeCare = useCallback(async () => {
    if (!native || !enabled || !ready || permission !== "granted") return false;
    const current = ++run.current;
    const tasks = wanted ? await userDataApi.tasks().catch(() => []) : [];
    // Si entretanto empezó otra programación, esta ya está anticuada.
    if (current !== run.current) return false;
    await cancelCareNotifications();
    if (!wanted) return false;
    const notifications = buildDailyReminders([
      ...upcoming.map((item) => ({ date: item.date, text: `${item.action}: ${item.plant}` })),
      ...tasks.filter((task) => !task.completed).map((task) => ({ date: task.dueDate, text: task.title })),
    ], { hour, minute }).map((item, index) => ({
      id: 10000 + index, title: item.title, body: item.body,
      schedule: { at: item.at, allowWhileIdle: true }, extra: { source: "plantlive-care" },
    }));
    if (notifications.length) await LocalNotifications.schedule({ notifications });
    setSubscriptionStatus("active");
    return true;
  }, [enabled, hour, minute, native, permission, ready, upcoming, wanted]);

  const check = useCallback(async () => {
    if (native) return;
    if (!enabled || !supported || window.Notification.permission !== "granted") return;
    const today = isoDate();
    for (const item of upcoming.filter((candidate) => candidate.date <= today)) {
      const key = `plantlive-notified-${item.id}-${item.date}`;
      try {
        if (localStorage.getItem(key)) continue;
      } catch { /* Storage may be restricted on mobile. */ }
      const delivered = await showNotification(`${item.icon} ${item.action}`, {
        body: `${item.plant} necesita tu atención hoy.`,
        icon: "/icons/icon-192.png",
        tag: item.id,
      });
      if (delivered) {
        try { localStorage.setItem(key, "1"); } catch { /* Notification was still delivered. */ }
      }
    }
  }, [enabled, native, showNotification, supported, upcoming]);

  useEffect(() => {
    check().catch(() => {});
    const timer = window.setInterval(() => { check().catch(() => {}); }, 60 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [check]);

  const syncPushSubscription = useCallback(async () => {
    if (native) return scheduleNativeCare();
    if (!enabled || !supported || window.Notification.permission !== "granted") return false;
    const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim();
    if (!vapidKey) throw new Error("Falta configurar VITE_VAPID_PUBLIC_KEY en Vercel.");
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      throw new Error("Este navegador no admite notificaciones push.");
    }
    setSubscriptionStatus("syncing");
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    let created = false;
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: toUint8Array(vapidKey),
      });
      created = true;
    }
    await userDataApi.savePushSubscription(subscription.toJSON());
    setSubscriptionStatus("active");
    if (created) trackEvent("notifications_activated");
    return true;
  }, [enabled, native, scheduleNativeCare, supported]);

  useEffect(() => {
    if (!enabled || permission !== "granted") {
      setSubscriptionStatus("idle");
      return;
    }
    const sync = () => syncPushSubscription().catch(() => setSubscriptionStatus("error"));
    const timer = window.setTimeout(sync, native ? 500 : 0);
    if (native) window.addEventListener("plantlive:tasks-changed", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("plantlive:tasks-changed", sync);
    };
  }, [enabled, native, permission, syncPushSubscription]);

  // Al cerrar sesión no deben seguir llegando avisos de esa cuenta.
  const wasEnabled = useRef(false);
  useEffect(() => {
    if (native && wasEnabled.current && !enabled) { run.current += 1; cancelCareNotifications().catch(() => {}); }
    wasEnabled.current = enabled;
  }, [enabled, native]);

  const openRef = useRef(onOpen);
  useEffect(() => { openRef.current = onOpen; }, [onOpen]);
  useEffect(() => {
    if (!native) return undefined;
    const listener = LocalNotifications.addListener("localNotificationActionPerformed", () => openRef.current?.());
    return () => { listener.then((handle) => handle.remove()).catch(() => {}); };
  }, [native]);

  const requestPermission = async () => {
    if (native) {
      setSubscriptionStatus("syncing");
      let status = await LocalNotifications.checkPermissions();
      if (status.display !== "granted") status = await LocalNotifications.requestPermissions();
      const result = status.display === "granted" ? "granted" : "denied";
      setPermission(result);
      if (result !== "granted") {
        setSubscriptionStatus("error");
        throw new Error("Android no concedió el permiso. Actívalo en Ajustes → Aplicaciones → PlantLive → Notificaciones.");
      }
      trackEvent("notifications_activated", { platform: "android" });
      setSubscriptionStatus("active");
      return result;
    }
    if (isAppleMobile() && !isStandalone()) {
      throw new Error("En iPhone o iPad, abre esta web en Safari, pulsa Compartir → Añadir a pantalla de inicio y activa los avisos desde la app instalada.");
    }
    if (!supported || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      throw new Error("Este navegador no admite notificaciones push. En dispositivos Apple necesitas iOS/iPadOS 16.4 o posterior y abrir PlantLive desde la pantalla de inicio.");
    }
    if (window.Notification.permission === "denied") {
      throw new Error("Las notificaciones están bloqueadas. Actívalas para PlantLive en los ajustes de notificaciones del dispositivo o del navegador.");
    }
    const result = await window.Notification.requestPermission();
    setPermission(result);
    if (result === "denied") {
      throw new Error("Safari no concedió el permiso. Revisa los ajustes de notificaciones de PlantLive y vuelve a intentarlo.");
    }
    if (result === "granted") {
      await check();
      await syncPushSubscription();
    }
    return result;
  };
  return { permission, requestPermission, subscriptionStatus };
}
