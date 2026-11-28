export interface AuthState {
  authenticated: boolean;
  user?: string;
  role?: string;
}

export interface AdminMetrics {
  source: 'api-go-process';
  note: string;
  uptime_seconds: number;
  go_goroutines: number;
  memory_alloc_mib: number;
  memory_sys_mib: number;
  http_requests_total: number;
  http_errors_total: number;
  http_sample_size: number;
  http_median_ms: number;
  http_p95_ms: number;
  http_max_ms: number;
  measured_at: string;
}
