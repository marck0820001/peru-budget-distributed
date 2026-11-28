import { ClusterChart, InertiaChart } from '../components/Charts';
import { Icon } from '../components/Icons';
import { StatCard } from '../components/StatCard';
import { StatusPill } from '../components/StatusPill';
import { duration, formatDate, integer, quantity } from '../lib/format';
import type { Job, NodesResponse, PlatformHealth, TrainingReport } from '../types/api';
import type { Page } from '../components/Sidebar';

export function Dashboard({ health, nodes, jobs, selectedJob, report, navigate, selectJob }: {
  health: PlatformHealth | null;
  nodes: NodesResponse | null;
  jobs: Job[];
  selectedJob: Job | null;
  report: TrainingReport | null;
  navigate: (p: Page) => void;
  selectJob: (id: string) => void;
}) {
  const completed = jobs.filter(j => j.status === 'succeeded').length;
  const online = nodes?.nodes.filter(n => n.reachable).length ?? 0;
  return <div className="page-stack">
    <div className="hero">
      <div className="hero-text"><div className="eyebrow">INTELIGENCIA PRESUPUESTARIA</div>
        <h1>Una visión clara de la ejecución pública</h1>
        <p>Explora el entrenamiento de K-Means distribuido sobre las líneas presupuestarias del MEF, con seguimiento de nodos y resultados reales.</p>
        <button className="button button-light" onClick={() => navigate('training')}><Icon name="play" size={17}/> Nuevo entrenamiento <Icon name="arrow" size={16}/></button>
      </div>
      <div className="hero-art" aria-hidden="true">
        <span className="orbit orbit-one"/><span className="orbit orbit-two"/>
        <span className="hero-node node-one"/><span className="hero-node node-two"/><span className="hero-node node-three"/>
        <span className="hero-center"><Icon name="activity" size={42}/></span>
      </div>
    </div>
    <div className="stats-grid">
      <StatCard title="Filas del dataset" value={integer(health?.dataset_rows)} detail="Líneas municipales · MEF 2024–2025" icon={<Icon name="layers"/>}/>
      <StatCard title="Nodos accesibles" value={nodes ? `${online} / ${nodes.nodes.length}` : '—'} detail="Conectividad TCP en tiempo real" icon={<Icon name="cpu"/>} accent="green"/>
      <StatCard title="Trabajos completados" value={integer(completed)} detail={`${integer(jobs.length)} entrenamientos registrados`} icon={<Icon name="check"/>} accent="violet"/>
      <StatCard title="Última inercia" value={quantity(selectedJob?.inertia)} detail="Resultado del trabajo seleccionado" icon={<Icon name="chart"/>} accent="amber"/>
    </div>
    <div className="two-columns">
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">SEGMENTACIÓN</span><h2>Distribución de clústeres</h2></div><span className="mini-label">Modelo masivo · líneas</span></div>
        <ClusterChart sizes={selectedJob?.status === 'succeeded' ? selectedJob.cluster_sizes : undefined}/>
      </section>
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">OPTIMIZACIÓN</span><h2>Convergencia del modelo</h2></div><span className="mini-label">K-Means</span></div>
        <InertiaChart report={report}/>
      </section>
    </div>
    <div className="two-columns two-columns-bottom">
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">ACTIVIDAD RECIENTE</span><h2>Últimos entrenamientos</h2></div><button className="text-action" onClick={() => navigate('history')}>Ver todos <Icon name="arrow" size={15}/></button></div>
        {jobs.length === 0 ? <div className="empty-chart">Todavía no hay trabajos. Inicia tu primer entrenamiento desde la interfaz.</div> :
          <div className="recent-list">{jobs.slice(0, 4).map(job => <button key={job.id} className="recent-row" onClick={() => { selectJob(job.id); navigate('history'); }}>
            <div><strong>Modelo K={job.k}</strong><small>{formatDate(job.started_at)} · {job.id.slice(0, 8)}</small></div>
            <StatusPill status={job.status}/><Icon name="arrow" size={16}/></button>)}</div>}
      </section>
      <section className="panel infrastructure-brief"><div className="panel-heading"><div><span className="section-tag">OPERACIÓN</span><h2>Salud del clúster</h2></div><button className="text-action" onClick={() => navigate('infrastructure')}>Ver detalles <Icon name="arrow" size={15}/></button></div>
        <div className="health-rows"><div><span><Icon name="cpu" size={18}/> Coordinación TCP</span><StatusPill status={nodes && online === nodes.nodes.length && online > 0 ? 'online' : 'offline'}/></div>
          <div><span><Icon name="layers" size={18}/> Último modelo</span><strong>{selectedJob?.status === 'succeeded' ? `${integer(selectedJob.iterations)} iteraciones` : '—'}</strong></div>
          <div><span><Icon name="clock" size={18}/> Duración</span><strong>{duration(report?.training_duration_ms)}</strong></div></div>
        <p className="fineprint">La conexión TCP verifica accesibilidad, no garantiza por sí sola el resultado de un entrenamiento.</p>
      </section>
    </div>
  </div>;
}
