import type {
  Job, JobsResponse, NodesResponse, PlatformHealth, StorageHealth,
  TrainAccepted, TrainInput, TrainingReport
} from '../types/api';
import type { AuthState, AdminMetrics } from '../types/admin';
import type { MunicipalFilters, MunicipalProfiles, MunicipalScenario, MunicipalSimulation, MunicipalSummary } from '../types/municipal';

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  // URL relativa: funciona con el proxy Vite (desarrollo) y Nginx (Docker).
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(path, {
      ...options,
      signal: controller.signal,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = (body && typeof body === 'object' && 'error' in body &&
        typeof body.error === 'string') ? body.error : `Error HTTP ${response.status}`;
      throw new ApiError(response.status, message);
    }
    return body as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('La consulta agotó el tiempo máximo de 15 segundos.');
    }
    throw new Error('No se pudo contactar a la API. Verifica que los contenedores estén activos.');
  } finally {
    window.clearTimeout(timer);
  }
}

export const platformApi = {
  me: () => request<AuthState>('/api/v1/auth/me'),
  login: (username: string, password: string) => request<AuthState>('/api/v1/auth/login', {
    method: 'POST', body: JSON.stringify({ username, password })
  }),
  logout: () => request<AuthState>('/api/v1/auth/logout', { method: 'POST' }),
  adminMetrics: () => request<AdminMetrics>('/api/v1/admin/metrics'),
  health: () => request<PlatformHealth>('/health'),
  storage: () => request<StorageHealth>('/api/v1/storage/health'),
  nodes: () => request<NodesResponse>('/api/v1/cluster/nodes'),
  jobs: () => request<JobsResponse>('/api/v1/jobs'),
  job: (id: string) => request<Job>(`/api/v1/jobs/${encodeURIComponent(id)}`),
  report: (id: string) => request<TrainingReport>(`/api/v1/jobs/${encodeURIComponent(id)}/result`),
  municipalSummary: () => request<MunicipalSummary>('/api/v1/municipal/summary'),
  municipalProfiles: (filters: MunicipalFilters) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
    });
    return request<MunicipalProfiles>(`/api/v1/municipal/profiles?${params.toString()}`);
  },
  municipalSimulate: (scenario: MunicipalScenario) => request<MunicipalSimulation>('/api/v1/municipal/simulate', {
    method: 'POST', body: JSON.stringify(scenario)
  }),
  train: (data: TrainInput) => request<TrainAccepted>('/api/v1/train', {
    method: 'POST', body: JSON.stringify(data)
  })
};
