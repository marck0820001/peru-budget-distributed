import { useCallback, useEffect, useState } from 'react';
import { platformApi } from '../services/api';
import type { Job, NodesResponse, PlatformHealth, StorageHealth, TrainingReport } from '../types/api';

export interface PlatformState {
  health: PlatformHealth | null;
  nodes: NodesResponse | null;
  storage: StorageHealth | null;
  jobs: Job[];
  loading: boolean;
  alert: string | null;
  updatedAt: Date | null;
  refresh: () => Promise<void>;
}

export function usePlatform(): PlatformState {
  const [health, setHealth] = useState<PlatformHealth | null>(null);
  const [nodes, setNodes] = useState<NodesResponse | null>(null);
  const [storage, setStorage] = useState<StorageHealth | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    const [h, n, s, j] = await Promise.allSettled([
      platformApi.health(), platformApi.nodes(), platformApi.storage(), platformApi.jobs()
    ]);
    const failures: string[] = [];
    if (h.status === 'fulfilled') setHealth(h.value);
    else { setHealth(null); failures.push('API'); }
    if (n.status === 'fulfilled') setNodes(n.value);
    else { setNodes(null); failures.push('nodos'); }
    if (s.status === 'fulfilled') setStorage(s.value);
    else { setStorage(null); failures.push('almacenamiento'); }
    if (j.status === 'fulfilled') setJobs(j.value.jobs ?? []);
    else { setJobs([]); failures.push('trabajos'); }
    setAlert(failures.length ? `No se pudieron consultar: ${failures.join(', ')}.` : null);
    setUpdatedAt(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => { void refresh(); }, 5000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  return { health, nodes, storage, jobs, loading, alert, updatedAt, refresh };
}

export function useJobReport(job: Job | null): {
  report: TrainingReport | null;
  loading: boolean;
  error: string | null;
} {
  const [report, setReport] = useState<TrainingReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = job?.id;
  const status = job?.status;
  useEffect(() => {
    let active = true;
    setReport(null);
    setError(null);
    setLoading(false);
    if (!id || status !== 'succeeded') return () => { active = false; };
    setLoading(true);
    void platformApi.report(id).then(data => {
      if (active) setReport(data);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : String(cause));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, status]);
  return { report, loading, error };
}
