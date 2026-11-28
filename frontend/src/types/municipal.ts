export interface MunicipalCluster {
  id: number;
  name: string;
  count: number;
  description: string;
}

export interface MunicipalYearSummary {
  year: number;
  count: number;
  pim: number;
  devengado: number;
  execution_rate: number;
}

export interface MunicipalSummary {
  model: {
    k: number;
    seed: number;
    rows: number;
    iterations: number;
    inertia: number;
    source: string;
    unit: string;
    warning: string;
  };
  years: MunicipalYearSummary[];
  clusters: MunicipalCluster[];
  departments: string[];
}

export interface MunicipalProfile {
  year: number;
  code: string;
  department: string;
  name: string;
  cluster: number;
  distance: number;
  pia: number;
  pim: number;
  devengado: number;
  execution_rate: number;
  project_share: number;
  q4_share: number;
  monthly_cv: number;
  modification: number;
}

export interface MunicipalProfiles {
  total: number;
  limit: number;
  offset: number;
  profiles: MunicipalProfile[];
  note: string;
}

export interface MunicipalFilters {
  year?: number;
  department?: string;
  q?: string;
  cluster?: number;
  offset?: number;
  limit?: number;
}

export interface MunicipalScenario {
  pia: number;
  pim: number;
  devengado: number;
  project_share: number;
  q4_share: number;
  monthly_cv: number;
}

export interface MunicipalSimulation {
  cluster: MunicipalCluster;
  distances: number[];
  scaled_features: number[];
  raw_features: Record<string, number>;
  scenario: boolean;
  warning: string;
}
