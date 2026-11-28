import { useEffect, useMemo, useState } from 'react';
import { Icon } from './components/Icons';
import { Sidebar, type Page } from './components/Sidebar';
import { StatusPill } from './components/StatusPill';
import { useJobReport, usePlatform } from './hooks/usePlatform';
import { Dashboard } from './pages/Dashboard';
import { Training } from './pages/Training';
import { History } from './pages/History';
import { Infrastructure } from './pages/Infrastructure';
import { Login } from './pages/Login';
import { Impact } from './pages/Impact';
import { platformApi } from './services/api';
import type { TrainInput } from './types/api';
import type { AdminMetrics } from './types/admin';

const headings: Record<Page, string> = {
  dashboard: 'Resumen general', training: 'Entrenamiento ML', history: 'Historial de modelos',
  infrastructure: 'Infraestructura', impact: 'Impacto social'
};

export default function App() {
  const [page, setPage] = useState<Page>('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const platform = usePlatform();
  const [authUser, setAuthUser] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminMetrics, setAdminMetrics] = useState<AdminMetrics | null>(null);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void platformApi.me().then(result => {
      if (active) {
        setAuthUser(result.authenticated ? (result.user ?? 'admin') : null);
        setAuthError(null);
      }
    }).catch((error: unknown) => {
      if (active) setAuthError(error instanceof Error ? error.message : String(error));
    }).finally(() => { if (active) setCheckingAuth(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (page !== 'infrastructure' || !authUser) return;
    let active = true;
    const load = () => {
      void platformApi.adminMetrics().then(result => {
        if (active) { setAdminMetrics(result); setMetricsError(null); }
      }).catch((error: unknown) => {
        if (active) setMetricsError(error instanceof Error ? error.message : String(error));
      });
    };
    load();
    const timer = window.setInterval(load, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [page, authUser]);

  async function login(username: string, password: string) {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const result = await platformApi.login(username, password);
      if (!result.authenticated) throw new Error('El servidor rechazó la sesión.');
      setAuthUser(result.user ?? username);
      await platform.refresh();
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : String(error));
    } finally { setAuthBusy(false); }
  }

  async function logout() {
    try { await platformApi.logout(); }
    finally { setAuthUser(null); setAdminMetrics(null); setPage('dashboard'); }
  }

  useEffect(() => {
    if (!selectedId && platform.jobs.length) {
      const candidate = platform.jobs.find(j => j.status === 'succeeded') ?? platform.jobs[0];
      setSelectedId(candidate.id);
    }
  }, [platform.jobs, selectedId]);

  const selectedJob = useMemo(() => platform.jobs.find(j => j.id === selectedId) ?? null,
    [platform.jobs, selectedId]);
  const reportState = useJobReport(selectedJob);

  async function startTraining(input: TrainInput) {
    setSubmitting(true);
    try {
      const accepted = await platformApi.train(input);
      setSelectedId(accepted.job_id);
      setPage('training');
      await platform.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  if (checkingAuth) return <main className="auth-loading">Comprobando la sesión de PeruBudget…</main>;
  if (!authUser) return <Login onLogin={login} busy={authBusy} error={authError}/>;

  return <div className="shell">
    <Sidebar page={page} onNavigate={setPage} open={menuOpen} onClose={() => setMenuOpen(false)}/>
    <main className="main-area">
      <header className="topbar">
        <div className="topbar-left"><button className="mobile-menu" aria-label="Abrir menú" onClick={() => setMenuOpen(true)}><Icon name="menu"/></button>
          <span className="topbar-path">Plataforma <span>/</span> <strong>{headings[page]}</strong></span>
        </div>
        <div className="topbar-actions">
          <div className="topbar-status"><span className="topbar-status-label">API:</span><StatusPill status={platform.health?.status === 'ok' ? 'online' : platform.loading ? 'pending' : 'offline'}/></div>
          <button className="button button-outline refresh-button" onClick={() => { void platform.refresh(); }}><Icon name="refresh" size={17}/> <span>Actualizar</span></button>
          <span className="avatar" title={`Sesión activa: ${authUser}`}>{authUser.slice(0, 2).toUpperCase()}</span>
          <button className="button button-outline" onClick={() => { void logout(); }} title="Cerrar sesión">Salir</button>
        </div>
      </header>
      <div className="main-content">
        {platform.alert && <div role="alert" className="notice notice-error connection-alert"><Icon name="alert" size={18}/>{platform.alert} Revisa Docker Compose y la ruta del proxy.</div>}
        {page === 'dashboard' && <Dashboard health={platform.health} nodes={platform.nodes} jobs={platform.jobs} selectedJob={selectedJob}
          report={reportState.report} navigate={setPage} selectJob={setSelectedId}/>}
        {page === 'training' && <Training selectedJob={selectedJob} report={reportState.report} onTrain={startTraining} working={submitting}/>}
        {page === 'history' && <History jobs={platform.jobs} selectedId={selectedId} onSelect={setSelectedId}
          selectedJob={selectedJob} report={reportState.report} loading={reportState.loading} error={reportState.error}/>}
        {page === 'infrastructure' && <Infrastructure health={platform.health} nodes={platform.nodes} storage={platform.storage} metrics={adminMetrics} metricsError={metricsError}/>}
        {page === 'impact' && <Impact health={platform.health} job={selectedJob}/>}
        <footer className="footer"><span>PeruBudget Distributed · UPC CC65 · TB2</span>
          <span>{platform.updatedAt ? `Actualizado: ${platform.updatedAt.toLocaleTimeString('es-PE')}` : 'Conectando…'} · Refresco automático cada 5 s</span></footer>
      </div>
    </main>
  </div>;
}
