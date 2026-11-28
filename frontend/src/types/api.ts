// Contratos validados contra internal/api/server.go de la rama develop (PC4).
export type JobStatus = 'running' | 'succeeded' | 'failed';

export interface PlatformHealth {
  status: string;
  service: string;
  dataset_rows: number;
  features: string[];
  node_count: number;
}

export interface NodeState {
  address: string;
  reachable: boolean;
}

export interface NodesResponse {
  nodes: NodeState[];
  note: string;
}

export interface StorageHealth {
  mongodb: string;
  redis: string;
}

export interface Job {
  id: string;
  status: JobStatus;
  k: number;
  seed: number;
  node_count: number;
  dataset_rows: number;
  started_at: string;
  finished_at?: string;
  report?: string;
  inertia?: number;
  iterations?: number;
  cluster_sizes?: number[];
  converged?: boolean;
  error?: string;
}

export interface JobsResponse {
  jobs: Job[];
}

export interface TrainInput {
  k: number;
  seed: number;
  max_iterations: number;
}

export interface TrainAccepted {
  job_id: string;
  status: 'running';
  status_url: string;
}

export interface IterationHistory {
  iteration: number;
  inertia_before_update: number;
  max_centroid_shift: number;
  empty_clusters: number;
}

export interface TrainingReport {
  rows: number;
  features: string[];
  k: number;
  workers: number;
  seed: number;
  centroids_scaled: number[][];
  cluster_sizes: number[];
  inertia: number;
  iterations: number;
  converged: boolean;
  training_duration_ms: number;
  history: IterationHistory[];
  note?: string;
}
