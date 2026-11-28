import { useEffect, useState, type FormEvent } from 'react';
import { ClusterChart } from '../components/Charts';
import { Icon } from '../components/Icons';
import { integer, percent } from '../lib/format';
import { platformApi } from '../services/api';
import type { Job, PlatformHealth } from '../types/api';
import type { MunicipalProfile, MunicipalProfiles, MunicipalScenario, MunicipalSimulation, MunicipalSummary } from '../types/municipal';

const soles = (v: number | undefined) => v == null ? '—' : new Intl.NumberFormat('es-PE', {
  style: 'currency', currency: 'PEN', maximumFractionDigits: 0
}).format(v);
const pct = (v: number | undefined) => v == null ? '—' : percent(v);

const initialScenario = {
  pia: '3000000', pim: '6000000', devengado: '2700000',
  project_share: '50', q4_share: '55', monthly_cv: '1'
};

type ScenarioForm = typeof initialScenario;

function scenarioFromProfile(p: MunicipalProfile): ScenarioForm {
  return {
    pia: String(p.pia), pim: String(p.pim), devengado: String(p.devengado),
    project_share: String(Number((p.project_share * 100).toFixed(3))),
    q4_share: String(Number((p.q4_share * 100).toFixed(3))),
    monthly_cv: String(Number(p.monthly_cv.toFixed(4)))
  };
}

export function Impact({ health, job }: { health: PlatformHealth | null; job: Job | null }) {
  const [summary, setSummary] = useState<MunicipalSummary | null>(null);
  const [rows, setRows] = useState<MunicipalProfiles | null>(null);
  const [year, setYear] = useState('2025');
  const [department, setDepartment] = useState('');
  const [cluster, setCluster] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<MunicipalProfile | null>(null);
  const [form, setForm] = useState<ScenarioForm>(initialScenario);
  const [simulation, setSimulation] = useState<MunicipalSimulation | null>(null);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [working, setWorking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    platformApi.municipalSummary().then(data => {
      if (active) { setSummary(data); setError(''); }
    }).catch(e => {
      if (active) setError(e instanceof Error ? e.message : 'No se pudo cargar el modelo municipal.');
    });
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      platformApi.municipalProfiles({
        year: year ? Number(year) : undefined,
        department: department || undefined,
        cluster: cluster ? Number(cluster) : undefined,
        q: search.trim() || undefined,
        offset, limit: 15
      }).then(data => {
        if (active) { setRows(data); setListError(''); }
      }).catch(e => {
        if (active) setListError(e instanceof Error ? e.message : 'No se pudo consultar municipalidades.');
      }).finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [year, department, cluster, search, offset, refresh]);

  function selectProfile(profile: MunicipalProfile) {
    setSelected(profile);
    setForm(scenarioFromProfile(profile));
    setSimulation(null);
    document.getElementById('municipal-simulator')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function submitSimulation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed: MunicipalScenario = {
      pia: Number(form.pia), pim: Number(form.pim), devengado: Number(form.devengado),
      project_share: Number(form.project_share) / 100,
      q4_share: Number(form.q4_share) / 100,
      monthly_cv: Number(form.monthly_cv)
    };
    if (Object.values(parsed).some(n => !Number.isFinite(n))) { setError('Ingresa seis números válidos.'); return; }
    setWorking(true); setSimulation(null); setError('');
    try {
      setSimulation(await platformApi.municipalSimulate(parsed));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo calcular el escenario.');
    } finally { setWorking(false); }
  }

  const clusterSizes = summary?.clusters.map(c => c.count);
  return <div className="page-stack impact-page">
    <div className="page-intro"><span className="section-tag">CASO 6 · MEF · 2024–2025</span><h1>Impacto social y análisis municipal</h1>
      <p>Explora perfiles municipales reales y simula cómo cambian sus agrupaciones al modificar indicadores presupuestarios. Los resultados son descriptivos, no diagnósticos de irregularidades.</p></div>

    <div className="notice notice-info impact-warning"><Icon name="alert" size={19}/><div>
      <strong>Dos modelos independientes, dos unidades de análisis</strong>
      <p><strong>PC3 municipal:</strong> 3,783 perfiles ejecutora-año, seis indicadores, K=3, semilla 42. <strong>PC4 distribuido:</strong> {integer(health?.dataset_rows)} líneas presupuestarias, nueve variables, dos nodos TCP. No se deben interpretar los clústeres de líneas como clústeres de municipalidades.</p>
    </div></div>

    {error && <div role="alert" className="notice notice-error"><Icon name="alert" size={18}/>{error} <button className="table-link" type="button" onClick={() => { setRefresh(n => n + 1); setError(''); }}>Reintentar</button></div>}

    <div className="stats-grid impact-stats">
      <div className="stat-card"><span className="stat-title">Perfiles municipales</span><div className="stat-value">{integer(summary?.model.rows)}</div><span className="stat-foot">Municipio–año · fuente MEF</span></div>
      <div className="stat-card"><span className="stat-title">Municipios elegibles 2025</span><div className="stat-value">{integer(summary?.years.find(y => y.year === 2025)?.count)}</div><span className="stat-foot">Registros auditados en PC3</span></div>
      <div className="stat-card"><span className="stat-title">Clústeres municipales</span><div className="stat-value">{integer(summary?.model.k)}</div><span className="stat-foot">K-Means Go · 54 iteraciones</span></div>
      <div className="stat-card"><span className="stat-title">Clústeres de líneas (PC4)</span><div className="stat-value">{job?.status === 'succeeded' ? job.k : '—'}</div><span className="stat-foot">Modelo masivo separado</span></div>
    </div>

    <div className="two-columns"><section className="panel"><div className="panel-heading"><div><span className="section-tag">PERFILES MEF</span><h2>Distribución de municipalidades</h2></div></div>
      <ClusterChart sizes={clusterSizes} unit="perfiles ejecutora-año"/>
      <div className="municipal-cluster-legend">{summary?.clusters.map(c => <div key={c.id}><strong>C{c.id}: {c.name}</strong><p>{c.description}</p></div>)}</div>
    </section><section className="panel"><div className="panel-heading"><div><span className="section-tag">EVOLUCIÓN ANUAL</span><h2>Ejecución presupuestal agregada</h2></div></div>
      {summary?.years.map(y => <div className="municipal-year" key={y.year}>
        <div className="municipal-year-head"><strong>{y.year}</strong><strong>{pct(y.execution_rate)}</strong></div>
        <div className="municipal-progress"><div style={{ width: `${Math.min(100, Math.max(0, y.execution_rate * 100))}%` }}/></div>
        <small>{integer(y.count)} perfiles · Devengado: {soles(y.devengado)} · PIM: {soles(y.pim)}</small>
      </div>)}
      <div className="notice notice-info"><Icon name="alert" size={17}/>La tasa agregada es devengado / PIM de los perfiles elegibles; no es una tasa de todas las entidades del Perú.</div>
    </section></div>

    <section className="panel"><div className="panel-heading"><div><span className="section-tag">IDENTIFICACIÓN Y FILTRADO</span><h2>Municipalidades del MEF</h2></div><span className="mini-label">Ordenadas por ejecución ascendente</span></div>
      <div className="municipal-filter-grid"><label>Ejercicio<select value={year} onChange={e => { setYear(e.target.value); setOffset(0); }}><option value="">Ambos años</option><option value="2024">2024</option><option value="2025">2025</option></select></label>
        <label>Departamento<select value={department} onChange={e => { setDepartment(e.target.value); setOffset(0); }}><option value="">Todos</option>{summary?.departments.map(d => <option key={d} value={d}>{d}</option>)}</select></label>
        <label>Clúster<select value={cluster} onChange={e => { setCluster(e.target.value); setOffset(0); }}><option value="">Todos</option>{summary?.clusters.map(c => <option value={c.id} key={c.id}>C{c.id} · {c.name}</option>)}</select></label>
        <label>Nombre o código<input type="search" placeholder="Buscar municipalidad..." value={search} onChange={e => { setSearch(e.target.value); setOffset(0); }}/></label></div>
      {listError && <div className="notice notice-error" role="alert">{listError}</div>}
      <div className="municipal-table-meta"><span>{loading ? 'Consultando…' : `${integer(rows?.total)} perfiles encontrados`}</span><span>Página {Math.floor(offset / 15) + 1}</span></div>
      <div className="table-scroll"><table className="data-table municipal-table"><thead><tr><th>Municipalidad</th><th>Año / Dpto.</th><th>PIM</th><th>Devengado</th><th>Ejecución</th><th>Perfil</th><th>Acción</th></tr></thead>
        <tbody>{rows?.profiles.map(p => <tr key={`${p.year}-${p.code}`}>
          <td><strong title={p.name}>{p.name}</strong><small>{p.code}</small></td><td>{p.year}<small>{p.department}</small></td><td>{soles(p.pim)}</td><td>{soles(p.devengado)}</td><td><strong>{pct(p.execution_rate)}</strong></td>
          <td>C{p.cluster}</td><td><button type="button" className="table-link" onClick={() => selectProfile(p)}>Simular</button></td>
        </tr>) ?? null}{!loading && !rows?.profiles.length && <tr><td className="empty-table" colSpan={7}>No hay perfiles para los filtros seleccionados.</td></tr>}</tbody></table></div>
      <div className="municipal-pagination"><button type="button" className="button button-outline" disabled={offset===0} onClick={() => setOffset(v => Math.max(0, v - 15))}>Anterior</button>
        <button type="button" className="button button-outline" disabled={!rows || offset + 15 >= rows.total} onClick={() => setOffset(v => v + 15)}>Siguiente</button></div>
      <p className="fineprint">Un porcentaje de ejecución bajo puede requerir contextualización; no implica una infracción ni determina por sí solo el resultado del clúster.</p>
    </section>

    <div className="two-columns municipal-simulation" id="municipal-simulator">
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">SIMULACIÓN DESCRIPTIVA</span><h2>Escenario presupuestario</h2></div></div>
        {selected ? <div className="selected-municipal"><span>Referencia seleccionada</span><strong>{selected.name}</strong><small>{selected.department} · {selected.year} · Clúster real C{selected.cluster}</small></div> : <p className="body-copy">Selecciona «Simular» en la tabla para cargar una municipalidad real, o utiliza los valores de ejemplo del formulario.</p>}
        <form className="form-stack" onSubmit={submitSimulation}>
          {([['pia','PIA (S/)'],['pim','PIM (S/)'],['devengado','Devengado anual (S/)'],['project_share','Proyectos en devengado (%)'],['q4_share','Concentración octubre–diciembre (%)'],['monthly_cv','Coeficiente de variación mensual']] as [keyof ScenarioForm,string][]).map(([key,label]) =>
            <label className="field" key={key}><span>{label}</span><input required inputMode="decimal" type="number" step="any" value={form[key]} onChange={e => setForm(s => ({...s,[key]:e.target.value}))}/></label>)}
          <button className="button button-primary" type="submit" disabled={working}>{working ? 'Clasificando escenario…' : 'Simular perfil municipal'}</button>
        </form>
      </section>
      <section className="panel"><div className="panel-heading"><div><span className="section-tag">K-MEANS MUNICIPAL · PC3</span><h2>Resultado de simulación</h2></div></div>
        {simulation ? <div className="municipal-result">
          <span className="municipal-result-label">Centroide más cercano</span><div className="municipal-result-main">C{simulation.cluster.id}</div>
          <h3>{simulation.cluster.name}</h3><p>{simulation.cluster.description}</p>
          {selected && <div className="municipal-compare">Registro original: <strong>C{selected.cluster}</strong> <span>→</span> Escenario: <strong>C{simulation.cluster.id}</strong></div>}
          <div className="municipal-distance"><strong>Distancia euclidiana por centroide</strong>{simulation.distances.map((d,i) => <div key={i}><span>C{i}</span><div className="municipal-progress"><div style={{width:`${Math.min(100,100*d/Math.max(1,...simulation.distances))}%`}}/></div><span>{d.toFixed(3)}</span></div>)}</div>
          <div className="notice notice-info"><Icon name="alert" size={17}/>{simulation.warning}</div>
        </div> : <div className="municipal-empty"><Icon name="activity" size={30}/><strong>Sin simulación ejecutada</strong><p>El resultado utilizará el escalador robusto y los centroides municipales entrenados en Go. No modifica datos reales.</p></div>}
      </section>
    </div>
    <div className="notice notice-info"><Icon name="alert" size={18}/><div><strong>Impacto social: priorización, no acusación.</strong> La pregunta que responde el modelo es qué perfiles municipales ameritan atención por bajos niveles de ejecución, cambios presupuestarios y gasto al cierre. Ningún clúster prueba corrupción o determina causalidad.</div></div>
  </div>;
}
