import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import "./App.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { PlantChatbot } from "./components/PlantChatbot";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { ScrollManager } from "./components/ScrollManager";
import { SeoManager } from "./components/SeoManager";
import { Analytics } from "./components/Analytics";
import { FeedbackButton } from "./components/FeedbackButton";
import { FirstUseGuide } from "./components/FirstUseGuide";
import { AuthProvider } from "./contexts/AuthContext";
import { useAuth } from "./contexts/authStore";
import { useCareNotifications } from "./hooks/useCareNotifications";
import { usePlants } from "./hooks/usePlants";
import { AboutPage } from "./pages/AboutPage";
import { AuthPage } from "./pages/AuthPage";
import { DiagnosisPage } from "./pages/DiagnosisPage";
import { HomePage } from "./pages/HomePage";
import { MyPlantsPage } from "./pages/MyPlantsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { LegalPage } from "./pages/LegalPage";
import { DashboardPage } from "./pages/DashboardPage";
import { CalendarPage } from "./pages/CalendarPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { TermsPage } from "./pages/TermsPage";
import { VerifyEmailPage } from "./pages/VerifyEmailPage";
import { ChatPage } from "./pages/ChatPage";
import { BlogArticlePage, BlogPage } from "./pages/BlogPage";
import { PetToxicityPage } from "./pages/PetToxicityPage";
import { PlantFinderPage } from "./pages/PlantFinderPage";
import { PlantGuidePage, PlantGuidesPage } from "./pages/PlantGuidesPage";
import { DeleteAccountPage } from "./pages/DeleteAccountPage";
import { SeoLandingPage } from "./pages/SeoLandingPage";
import { wakeServer } from "./services/plantliveApi";
import { capturePhoto } from "./utils/nativeCamera";

function App() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef();
  const nativePermissionRequested = useRef(false);
  const notify = useCallback((message) => {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 4500);
  }, []);
  // El servidor gratuito se duerme: se despierta mientras el visitante prepara la foto.
  useEffect(() => { wakeServer(); }, []);
  const garden = usePlants(user, notify);
  const notifications = useCareNotifications(garden.upcoming, Boolean(user), {
    ready: !garden.loadingPlants, settings: garden.settings, onOpen: () => navigate("/plantas"),
  });
  const notificationRequest = useRef(notifications.requestPermission);
  notificationRequest.current = notifications.requestPermission;
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !user || notifications.permission !== "prompt" || nativePermissionRequested.current) return undefined;
    nativePermissionRequested.current = true;
    const timer = window.setTimeout(() => {
      notificationRequest.current().catch((error) => notify(error.message));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [user, notifications.permission, notify]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    const openNativeCamera = (event) => {
      const label = event.target.closest?.("label");
      const input = label?.querySelector?.('input[type="file"][capture]');
      if (!input) return;
      event.preventDefault();
      capturePhoto(({ target }) => {
        const transfer = new DataTransfer();
        transfer.items.add(target.files[0]);
        input.files = transfer.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }, notify);
    };
    document.addEventListener("click", openNativeCamera);
    return () => document.removeEventListener("click", openNativeCamera);
  }, [notify]);
  return <div className="app">
    <SeoManager />
    <ScrollManager />
    <Analytics />
    <Header />
    {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Cerrar aviso">×</button></div>}
    {garden.offline && <div className="offline-banner" role="status">Sin conexión: te mostramos la última copia guardada de tu jardín.</div>}
    <main><Routes>
      <Route path="/" element={<HomePage addPlant={garden.addPlant} notify={notify} authenticated={Boolean(user)} />} />
      <Route path="/panel" element={<ProtectedRoute><DashboardPage notify={notify} /></ProtectedRoute>} />
      <Route path="/plantas" element={<MyPlantsPage {...garden} notifications={notifications} notify={notify} authenticated={Boolean(user)} />} />
      <Route path="/calendario" element={<ProtectedRoute><CalendarPage upcoming={garden.upcoming} plants={garden.plants} completeWatering={garden.completeWatering} notify={notify} /></ProtectedRoute>} />
      <Route path="/diagnostico" element={<DiagnosisPage plants={garden.plants} addPlant={garden.addPlant} notify={notify} authenticated={Boolean(user)} />} />
      <Route path="/sobre-nosotros" element={<AboutPage />} />
      <Route path="/privacidad" element={<LegalPage />} />
      <Route path="/condiciones" element={<TermsPage />} />
      <Route path="/ajustes" element={<ProtectedRoute><SettingsPage notify={notify} /></ProtectedRoute>} />
      <Route path="/acceso" element={<AuthPage notify={notify} />} />
      <Route path="/restablecer" element={<ResetPasswordPage notify={notify} />} />
      <Route path="/verificar-email" element={<VerifyEmailPage />} />
      <Route path="/chatbot" element={<ChatPage authenticated={Boolean(user)} />} />
      <Route path="/blog" element={<BlogPage />} />
      <Route path="/blog/:slug" element={<BlogArticlePage />} />
      <Route path="/plantas-guia" element={<PlantGuidesPage />} />
      <Route path="/plantas-guia/:slug" element={<PlantGuidePage />} />
      <Route path="/plantas-toxicas-gatos-perros" element={<PetToxicityPage />} />
      <Route path="/que-planta-me-conviene" element={<PlantFinderPage notify={notify} />} />
      <Route path="/:slug" element={<SeoLandingPage />} />
      <Route path="/eliminar-cuenta" element={<DeleteAccountPage notify={notify} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></main>
    <PlantChatbot plants={garden.plants} authenticated={Boolean(user)} notify={notify} />
    <FeedbackButton user={user} notify={notify} />
    <FirstUseGuide user={user} plantCount={garden.plants.length} loadingPlants={garden.loadingPlants || garden.offline} />
    <Footer />
  </div>;
}

export default function RootApp() {
  return <ErrorBoundary><BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter></ErrorBoundary>;
}
