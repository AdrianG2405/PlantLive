// Evita que una página se quede cargando para siempre si falla la conexión.
export function LoadError({ onRetry }) {
  return <div className="route-loading load-error" role="alert"><p>No hemos podido cargar esta página.</p><button className="primary" onClick={onRetry}>Volver a intentarlo</button></div>;
}
