export interface AllocationItem {
  id: string;
  name: string;
  capacity: number;
  km: number;
  distance_km?: number;
  lat: number;
  lon: number;
  meals: number;
  eta: number;
  routing_source?: string;
  route_geometry?: [number, number][];
  vehicle_id?: string | null;
  vehicle_name?: string;
  priority_score?: number;
}

export interface AgentLogItem {
  agent?: string;
  tool: string;
  detail: string;
  status?: string;
  execution_mode?: string;
  duration_ms?: number;
  io_details?: {
    input?: Record<string, unknown>;
    output?: Record<string, unknown>;
  };
}

export interface ImpactMetrics {
  total_meals: number;
  planned_meals: number;
  confirmed_delivered_meals: number;
  unallocated_meals: number;
  waste_diversion_pct: number;
  estimated_food_kg_rescued: number;
  confirmed_food_kg_delivered: number;
  estimated_co2e_kg_avoided: number;
  methodology: string;
}

export interface BeforeAfterDiff {
  has_disruption: boolean;
  disruption_type: string | null;
  before_total: number;
  after_total: number;
  deltas: {
    ngo_id: string;
    before_meals: number;
    after_meals: number;
    delta: number;
  }[];
}

export interface PlanResponse {
  plan_id: string;
  version: number;
  status: string;
  blocked: boolean;
  allocations: AllocationItem[];
  unallocated: number;
  completed: Record<string, number>;
  solver_status: string;
  impact: ImpactMetrics;
  before_after: BeforeAfterDiff;
  mode: string;
  llm_model?: string | null;
  summary: string;
  logs: AgentLogItem[];
  donor?: {
    id: string;
    name: string;
    lat: number;
    lon: number;
  };
}

export type DisruptionType =
  | "ngo_rejection"
  | "capacity_reduction"
  | "delivery_delay"
  | "vehicle_breakdown"
  | "expiry_constraint"
  | "urgent_requirement";
