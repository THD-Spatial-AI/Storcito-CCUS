// same names as the AdOpT model cases
export type CaseApplication = "existing_projects" | "region" | "point_to_point" | "find_partners";

export type NutsLevel = "nuts1" | "nuts2" | "nuts3";

/** 0.5, 0.8 or 1, the shares the service has. */
export type RenewableShare = 0.5 | 0.8 | 1;

export interface CaseOptions {
  modes?: Array<"pipeline" | "road" | "rail">;
  sinks?: "storage_only" | "storage_and_utilisers";
  // existing_projects
  allow_new_connections?: boolean;
  // region
  rural_only?: boolean;
  min_emitter_t_per_yr?: number;
  storage_anywhere?: boolean;
  // region and find_partners
  max_km?: number;
  // find_partners, only when the site is an emitter
  partner_sink_kinds?: Array<"storage" | "export_terminal" | "utiliser">;
}

export interface CaseRequest {
  application: CaseApplication;
  /** co2_nodes ids, not used for region. */
  node_ids?: number[];
  region?: { nuts_level: NutsLevel; nuts_codes: string[] };
  options?: CaseOptions;
}

export interface EstimateRequest extends CaseRequest {
  renewable_share: RenewableShare;
  climate_year?: number;
}

export interface AdoptSupported {
  snapshot: string;
  node_ids: number[];
}

export interface CheckReport {
  problems: string[];
  warnings: string[];
  emitters: number;
  sinks: number;
  connections: number;
  nodes: number;
}

/** Case as sent to the model. */
export type CaseSettings = Record<string, unknown>;

export interface CheckResult {
  case: CaseSettings;
  report: CheckReport;
}

export interface EstimateVerdict {
  capture_pays: boolean;
  net_benefit_eur: number;
  total_with_capture_eur: number;
  total_baseline_eur: number;
}

// only the fields the ui uses, the service sends more
export interface EstimateSummary {
  point: 1 | 3;
  co2_captured_t: number;
  co2_stored_t: number;
  co2_delivered_to_utilisers_t: number;
  co2_vented_t: number;
  cost_eur: number;
  cost_capture_eur: number;
  cost_transport_eur: number;
  cost_storage_eur: number;
  cost_grid_electricity_eur: number;
  cost_renewables_eur: number;
  cost_co2_bought_by_utilisers_eur: number;
  co2_cost_eur: number;
  baseline_cost_eur: number;
  baseline_emissions_t: number;
  net_emissions_t: number;
  grid_emissions_t: number;
  avoided_t: number;
  electricity_mwh: number;
  pv_mw: number;
  wind_mw: number;
  battery_mwh: number;
  [field: string]: unknown;
}

export interface EstimateChainRow {
  point: 1 | 3;
  emitter_id: string;
  sink_id: string;
  mode: "pipeline" | "road" | "rail";
  km: number;
  t: number;
  transport_eur_per_t: number;
  rank_eur_per_t: number;
  [field: string]: unknown;
}

export interface EstimateSite {
  point: 1 | 3;
  node: string;
  zone: string;
  electricity_mwh: number;
  grid_import_mwh: number;
  grid_peak_mw: number;
  pv_mw: number;
  wind_mw: number;
  battery_mwh: number;
  curtailed_mwh: number;
}

export interface EstimatePoint {
  point: 1 | 3;
  summary: EstimateSummary;
  verdict: EstimateVerdict;
  chain: EstimateChainRow[];
  sites: EstimateSite[];
}

export interface Estimate {
  points: EstimatePoint[];
  assumptions: {
    co2_price: number;
    renewable_share: number;
    climate_year: number;
    snapshot: string;
    basis: string;
  };
}

export interface EstimateResult {
  case: CaseSettings;
  estimate: Estimate;
}
