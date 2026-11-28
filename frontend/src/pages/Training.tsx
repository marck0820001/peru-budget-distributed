import { useState, type FormEvent } from 'react';
import { ClusterChart, InertiaChart } from '../components/Charts';
import { Icon } from '../components/Icons';
import { StatusPill } from '../components/StatusPill';
import { duration, formatDate, integer, quantity } from '../lib/format';
import type { Job, TrainInput, TrainingReport } from '../types/api';

export function Training({ selectedJob, report, onTrain, working }: {
  selectedJob: Job | null;
  report: TrainingReport | null;
  onTrain: (input: TrainInput) => Promise<void>;
  working: boolean;
}) {
  const [k, setK] = useState(3);
  const [seed, setSeed] = useState(42);
  const [iterations, setIterations] = useState(25);
  const [error, setError] = useState<string | null>(null);
  const running = selectedJob?.status === 'running';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!Number.isInteger(k) || k < 2 || k > 16 || !Number.isSafeInteger(seed) ||
      !Number.isInteger(iterations) || iterations < 1 || iterations > 100) {
      setError('Verifica K (2–16), semilla entera e iteraciones (1–100).');
      return;
    }
    try { await onTrain({ k, seed, max_iterations: iterations }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
  }

  return <div className="page-stack">
    <div className="page-intro"><span className="section-tag">MOTOR DISTRIBUIDO</span><h1>Entrenamiento K-Means</h1>
      <p>Ejecuta un trabajo real sobre dos procesos TCP independientes. El servicio responde HTTP 202 y procesa las iteraciones de manera asíncrona.</p>
    </div>
    <div className="training-grid">
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">CONFIGURACIÓN</span><h2>Nuevo entrenamiento</h2></div><div className="panel-icon"><Icon name="cpu"/></div></div>
        <form className="form-stack" onSubmit={event => { void submit(event); }}>
          <label className="field"><span>Número de clústeres (K)</span><input type="number" min={2} max={16} step={1} value={k} onChange={e => setK(Number(e.target.value))}/><small>Entre 2 y 16; la referencia PC3 utiliza K=3.</small></label>
          <label className="field"><span>Semilla aleatoria</span><input type="number" step={1} value={seed} onChange={e => setSeed(Number(e.target.value))}/><small>Semilla 42 para la comparación reproducible.</small></label>
          <label className="field"><span>Máximo de iteraciones</span><input type="number" min={1} max={100} step={1} value={iterations} onChange={e => setIterations(Number(e.target.value))}/><small>La convergencia puede terminar antes del máximo.</small></label>
          {error && <div className="notice notice-error" role="alert"><Icon name="alert" size={18}/>{error}</div>}
          <button className="button button-primary button-wide" type="submit" disabled={working || running}><Icon name="play" size={17}/>{working ? 'Enviando…' : running ? 'Entrenamiento en ejecución' : 'Iniciar entrenamiento'}</button>
          <p className="fineprint">La API permite un entrenamiento activo por instancia. Un intento simultáneo devuelve HTTP 409.</p>
        </form>
      </section>
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">SEGUIMIENTO</span><h2>Estado del trabajo seleccionado</h2></div>{selectedJob && <StatusPill status={selectedJob.status}/>}</div>
        {!selectedJob ? <div className="empty-chart">No hay trabajo seleccionado. Inicia uno o selecciona un entrenamiento desde el historial.</div> : <>
          <div className="job-ref"><span>ID del trabajo</span><code>{selectedJob.id}</code></div>
          <div className="job-metrics">
            <div><small>Registros</small><strong>{integer(selectedJob.dataset_rows)}</strong></div>
            <div><small>Nodos</small><strong>{integer(selectedJob.node_count)}</strong></div>
            <div><small>K</small><strong>{selectedJob.k}</strong></div>
            <div><small>Iteraciones</small><strong>{integer(selectedJob.iterations)}</strong></div>
            <div><small>Inercia</small><strong>{quantity(selectedJob.inertia)}</strong></div>
            <div><small>Convergencia</small><strong>{selectedJob.converged === undefined ? '—' : selectedJob.converged ? 'Sí' : 'No'}</strong></div>
          </div>
          <div className="job-dates"><div>Inicio: {formatDate(selectedJob.started_at)}</div><div>Fin: {formatDate(selectedJob.finished_at)}</div></div>
          {running && <div className="notice notice-info"><span className="spinner"/>Se consultará el estado automáticamente cada 5 segundos.</div>}
          {selectedJob.error && <div role="alert" className="notice notice-error"><Icon name="alert" size={18}/>{selectedJob.error}</div>}
          {selectedJob.status === 'succeeded' && report && <div className="notice notice-good"><Icon name="check" size={18}/>Entrenamiento finalizado en {duration(report.training_duration_ms)}. Resultados reproducibles disponibles.</div>}
        </>}
      </section>
    </div>
    <div className="two-columns">
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">RESULTADOS</span><h2>Tamaño de clústeres</h2></div></div><ClusterChart sizes={selectedJob?.status === 'succeeded' ? selectedJob.cluster_sizes : undefined}/></section>
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">MODELO</span><h2>Evolución de la inercia</h2></div></div><InertiaChart report={report}/></section>
    </div>
  </div>;
}
