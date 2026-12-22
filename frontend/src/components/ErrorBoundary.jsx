import { Component } from "react";

export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error) { console.error("PlantLive", error); }

  render() {
    if (!this.state.failed) return this.props.children;
    return <section className="verification-page section" role="alert"><h1>Algo se ha torcido</h1><p>No hemos podido mostrar esta pantalla. Tus plantas siguen guardadas.</p><button className="primary" onClick={() => window.location.assign("/")}>Volver a PlantLive</button></section>;
  }
}
