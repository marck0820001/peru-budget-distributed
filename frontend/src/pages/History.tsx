import { ClusterChart } from '../components/Charts';
import { Icon } from '../components/Icons';
import { StatusPill } from '../components/StatusPill';
import { formatDate, integer, quantity } from '../lib/format';
import { platformApi } from '../services/api';
import type { Job, TrainingReport } from '../types/api';

export function History({ jobs, selectedId, onSelect, selectedJob, report, loading, error }: {
  jobs: Job[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  selectedJob: Job | null;
  report: TrainingReport | null;
  loading: boolean;
  error: string | null;
}) {
  async function download() {
    if (!selectedId) return;
    try {
      const data = report ?? await platformApi.report(selectedId);
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      link.href = url;
      link.download = `kmeans_${selectedId}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'No se pudo descargar el reporte.');
    }
  }
  return <div className="page-stack">
    <div className="page-intro"><span className="section-tag">AUDITORÍA Y REPRODUCIBILIDAD</span><h1>Historial de entrenamientos</h1>
      <p>Trabajos persistidos en MongoDB. Selecciona uno para inspeccionar el estado y descargar los centroides e historial de convergencia.</p></div>
    <section className="panel"><div className="panel-heading"><div><span className="section-tag">TRABAJOS</span><h2>{integer(jobs.length)} registros disponibles</h2></div></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Trabajo</th><th>Inicio</th><th>Estado</th><th>K</th><th>Nodos</th><th>Inercia</th><th/></tr></thead>
        <tbody>{jobs.map(job => <tr key={job.id} className={selectedId === job.id ? 'selected-row' : ''}>
          <td><code title={job.id}>{job.id.slice(0, 12)}…</code></td><td>{formatDate(job.started_at)}</td>
          <td><StatusPill status={job.status}/></td><td>{job.k}</td><td>{job.node_count}</td><td>{quantity(job.inertia)}</td>
          <td><button className="table-link" onClick={() => onSelect(job.id)}>Ver detalles</button></td>
        </tr>)}
        {!jobs.length && <tr><td colSpan={7} className="empty-table">Aún no hay trabajos registrados.</td></tr>}
        </tbody></table></div>
    </section>
    <section className="panel"><div className="panel-heading"><div><span className="section-tag">DETALLE</span><h2>Reporte del entrenamiento</h2></div>
      <button disabled={selectedJob?.status !== 'succeeded'} onClick={() => { void download(); }} className="button button-outline"><Icon name="download" size={16}/> Descargar JSON</button></div>
      {!selectedJob ? <div className="empty-chart">Selecciona un trabajo de la tabla.</div> : <>
        <div className="report-bar"><code>{selectedJob.id}</code><StatusPill status={selectedJob.status}/></div>
        {loading && <div className="notice notice-info"><span className="spinner"/>Cargando reporte…</div>}
        {error && <div className="notice notice-error" role="alert">{error}</div>}
        {selectedJob.error && <div className="notice notice-error" role="alert">{selectedJob.error}</div>}
        {report && <div className="report-body">
          <ClusterChart sizes={report.cluster_sizes}/>
          <div className="report-stats"><span>Registros <strong>{integer(report.rows)}</strong></span>
            <span>Variables <strong>{report.features.length}</strong></span>
            <span>Iteraciones <strong>{report.iterations}</strong></span>
            <span>Inercia <strong>{quantity(report.inertia)}</strong></span></div>
          <h3>Centroides escalados</h3>
          <div className="table-scroll"><table className="data-table compact-table"><thead><tr><th>Clúster</th>{report.features.map(f => <th key={f} title={f}>{f.replaceAll('_', ' ')}</th>)}</tr></thead>
            <tbody>{report.centroids_scaled.map((row, i) => <tr key={i}><td>C{i}</td>{row.map((v, j) => <td key={j}>{v.toFixed(3)}</td>)}</tr>)}</tbody></table></div>
          <p className="fineprint">Los centroides están en el espacio de características escaladas; no son montos presupuestarios expresados en soles.</p>
        </div>}
      </>}
    </section>
  </div>;
}
