import { Icon } from '../components/Icons';
import { StatusPill } from '../components/StatusPill';
import type { NodesResponse, PlatformHealth, StorageHealth } from '../types/api';
import type { AdminMetrics } from '../types/admin';

export function Infrastructure({ nodes, storage, health, metrics, metricsError }: {
  nodes: NodesResponse | null; storage: StorageHealth | null; health: PlatformHealth | null;
  metrics: AdminMetrics | null; metricsError: string | null;
}) {
  return <div className="page-stack"><div className="page-intro"><span className="section-tag">OBSERVABILIDAD</span><h1>Infraestructura distribuida</h1>
    <p>Monitoreo de conectividad entre la API de Go, los nodos de cálculo TCP y los almacenes MongoDB y Redis.</p></div>
    <div className="architecture-flow"><div className="arch-box arch-client"><Icon name="globe" size={25}/><strong>SPA React</strong><small>Navegador web</small></div><span className="arch-link">HTTP/JSON</span>
      <div className="arch-box arch-api"><Icon name="activity" size={25}/><strong>API Go</strong><small>:8080</small></div><span className="arch-link">TCP</span>
      <div className="arch-workers"><div className="arch-box"><Icon name="cpu" size={22}/><strong>Nodo A</strong></div><div className="arch-box"><Icon name="cpu" size={22}/><strong>Nodo B</strong></div></div></div>
    <div className="two-columns"><section className="panel"><div className="panel-heading"><div><span className="section-tag">CLÚSTER TCP</span><h2>Nodos de procesamiento</h2></div><span className="mini-label">Conectividad actual</span></div>
      <div className="service-list">{nodes?.nodes.map((node, i) => <div className="service-row" key={node.address}>
        <span className="service-icon"><Icon name="cpu"/></span><div><strong>Nodo ML {i + 1}</strong><small>{node.address}</small></div><StatusPill status={node.reachable ? 'online' : 'offline'}/></div>) ?? <div className="empty-chart">Sin respuesta del clúster.</div>}</div>
      <p className="fineprint">«Accesible» solo demuestra la apertura de una conexión TCP. La prueba real del cálculo es el entrenamiento distribuido y su reporte.</p></section>
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">PERSISTENCIA</span><h2>Servicios de almacenamiento</h2></div><span className="mini-label">API de diagnóstico</span></div>
        <div className="service-list"><div className="service-row"><span className="service-icon"><Icon name="database"/></span><div><strong>MongoDB</strong><small>Fuente persistente de trabajos</small></div><StatusPill status={storage?.mongodb === 'ok' ? 'online' : 'offline'}/></div>
          <div className="service-row"><span className="service-icon"><Icon name="layers"/></span><div><strong>Redis</strong><small>Caché read-through (TTL 60 s)</small></div><StatusPill status={storage?.redis === 'ok' ? 'online' : 'offline'}/></div>
          <div className="service-row"><span className="service-icon"><Icon name="activity"/></span><div><strong>API Go</strong><small>{health?.service ?? 'Sin conexión'}</small></div><StatusPill status={health?.status === 'ok' ? 'online' : 'offline'}/></div></div>
      </section></div>
    <section className="panel"><div className="panel-heading"><div><span className="section-tag">MÉTRICAS MEDIDAS</span><h2>Proceso API Go</h2></div><span className="mini-label">Actualización cada 5 segundos</span></div>
      {metricsError && <div role="alert" className="notice notice-error">{metricsError}</div>}
      {metrics ? <><div className="admin-metrics-grid">
        <div><span>Solicitudes HTTP</span><strong>{metrics.http_requests_total.toLocaleString('es-PE')}</strong></div>
        <div><span>Latencia P95</span><strong>{metrics.http_p95_ms.toFixed(2)} ms</strong></div>
        <div><span>Goroutines API</span><strong>{metrics.go_goroutines}</strong></div>
        <div><span>Memoria API</span><strong>{metrics.memory_alloc_mib.toFixed(1)} MiB</strong></div>
        <div><span>Uptime API</span><strong>{Math.floor(metrics.uptime_seconds / 60)} min</strong></div>
        <div><span>Errores HTTP</span><strong>{metrics.http_errors_total}</strong></div>
      </div>
      <p className="fineprint">Mediciones del <strong>proceso Go de la API</strong>, no de los contenedores TCP. P95 calculado sobre las {metrics.http_sample_size} últimas respuestas medidas (máximo 512). Tiempo máximo: {metrics.http_max_ms.toFixed(2)} ms.</p></>
        : <div className="empty-chart">Esperando métricas reales del proceso API Go.</div>}
    </section>
    <section className="panel"><div className="panel-heading"><div><span className="section-tag">DOCUMENTACIÓN</span><h2>Herramientas del servicio</h2></div></div>
      <div className="tools-grid"><a href="/docs" target="_blank" rel="noreferrer"><Icon name="layers"/> Swagger UI <Icon name="arrow" size={16}/></a>
        <a href="/openapi.yaml" target="_blank" rel="noreferrer"><Icon name="download"/> OpenAPI YAML <Icon name="arrow" size={16}/></a>
        <a href="/health" target="_blank" rel="noreferrer"><Icon name="activity"/> Health JSON <Icon name="arrow" size={16}/></a></div>
      <div className="notice notice-info"><Icon name="alert" size={18}/>La CPU, memoria y logs de cada nodo TCP todavía requieren instrumentación específica. El panel muestra únicamente métricas observadas de la API Go.</div>
    </section>
  </div>;
}
