import type { DisruptionType, PlanResponse } from "@/types/rescue";

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:8000" : "")
).replace(/\/+$/, "");

function getDemoSessionId(): string {
  const key = "rescueloop_session_id";
  try {
    let existing = window.sessionStorage.getItem(key);
    if (!existing || existing.length < 8) {
      const rand =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID().replace(/-/g, "")
          : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      existing = `sess_${rand.slice(0, 24)}`;
      window.sessionStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return "sess_fallback_client";
  }
}

export interface HealthResponse {
  status: string;
  version?: string;
  groq_configured: boolean;
  groq_model: string;
  osrm_enabled?: boolean;
}

export interface DonorRecord {
  id: string;
  name: string;
  donor_type: string;
  address: string;
  lat: number;
  lon: number;
  contact_name: string;
  is_demo: boolean;
}

export interface NgoRecord {
  id: string;
  name: string;
  capacity: number;
  current_load: number;
  km: number;
  lat: number;
  lon: number;
  priority_score: number;
  dietary_tags: string[];
  active: boolean;
  is_demo: boolean;
}

export interface DonationRecord {
  id: string;
  donor_id: string;
  title: string;
  food_type: string;
  meals_available: number;
  meals_delivered: number;
  expiry_minutes: number;
  storage_temp: string;
  human_verified: boolean;
  safety_notes: string;
  status: string;
  is_demo: boolean;
}

export interface VehicleRecord {
  id: string;
  name: string;
  capacity_meals: number;
  status: string;
  speed_kmh: number;
  lat: number;
  lon: number;
  is_demo: boolean;
}

export interface PlanSummaryRecord {
  id: string;
  version: number;
  status: string;
  total_meals: number;
  allocated_meals: number;
  unallocated_meals: number;
  mode: string;
  summary: string;
  created_at: string | null;
}

export interface DisruptionRecord {
  id: string;
  plan_id: string;
  disruption_type: string;
  target_id: string | null;
  resolution_summary: string;
  created_at: string | null;
}

export interface ImpactResponse {
  total_plans: number;
  total_disruptions: number;
  confirmed_meals_delivered: number;
  latest_planned_meals: number;
  latest_total_meals: number;
  latest_unallocated_meals: number;
  completion_rate_pct: number;
  estimated_food_kg_diverted: number;
  estimated_co2e_kg_avoided: number;
  ngo_breakdown: { ngo_id: string; name: string; planned: number; delivered: number }[];
  disruption_breakdown: { type: string; count: number }[];
  plan_snapshots: {
    plan_id: string;
    version: number;
    allocated: number;
    unallocated: number;
    status: string;
  }[];
}

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  if (!API_BASE) {
    throw new Error("VITE_API_BASE_URL is not configured for production.");
  }
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      "X-Session-ID": getDemoSessionId(),
      ...(options?.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    try {
      const parsed = JSON.parse(text) as { detail?: string };
      throw new Error(parsed.detail || text || `HTTP ${res.status}`);
    } catch {
      throw new Error(text || `HTTP ${res.status}`);
    }
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => requestJson<HealthResponse>("/health"),
  donors: () => requestJson<DonorRecord[]>("/donors"),
  createDonor: (body: {
    name: string;
    donor_type: string;
    address: string;
    contact_name: string;
    lat?: number;
    lon?: number;
  }) => requestJson<{ id: string; name: string }>("/donors", { method: "POST", body: JSON.stringify(body) }),
  updateDonor: (
    id: string,
    body: { name?: string; donor_type?: string; address?: string; contact_name?: string }
  ) => requestJson<{ id: string; name: string }>(`/donors/${id}`, { method: "PATCH", body: JSON.stringify(body) }),

  recipients: () => requestJson<NgoRecord[]>("/recipients"),
  createRecipient: (body: {
    name: string;
    capacity: number;
    km: number;
    lat: number;
    lon: number;
    priority_score: number;
  }) => requestJson<{ id: string; name: string }>("/recipients", { method: "POST", body: JSON.stringify(body) }),
  updateRecipient: (id: string, body: { capacity?: number; active?: boolean; priority_score?: number }) =>
    requestJson<{ id: string; capacity: number; active: boolean }>(`/recipients/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  donations: () => requestJson<DonationRecord[]>("/donations"),
  createDonation: (body: {
    donor_id: string;
    title: string;
    food_type: string;
    meals_available: number;
    expiry_minutes: number;
    storage_temp: string;
    human_verified: boolean;
    safety_notes: string;
  }) => requestJson<{ id: string; title: string }>("/donations", { method: "POST", body: JSON.stringify(body) }),
  updateDonation: (id: string, body: { human_verified?: boolean; status?: string; safety_notes?: string }) =>
    requestJson<{ id: string; human_verified: boolean; status: string }>(`/donations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  vehicles: () => requestJson<VehicleRecord[]>("/vehicles"),
  plans: () => requestJson<PlanSummaryRecord[]>("/plans"),
  disruptions: () => requestJson<DisruptionRecord[]>("/disruptions"),
  impact: () => requestJson<ImpactResponse>("/impact"),
  resetDemo: () => requestJson<{ status: string }>("/demo/reset", { method: "POST" }),
  confirmDelivery: (body: { plan_id: string; ngo_id: string; meals_confirmed: number }) =>
    requestJson<{ completed: Record<string, number>; allocation_delivered_total: number }>(
      "/deliveries/confirm",
      { method: "POST", body: JSON.stringify(body) }
    ),
  plan: (body: {
    meals: number;
    minutes: number;
    verified: boolean;
    excluded: string[];
    completed?: Record<string, number>;
    donation_id?: string | null;
    previous_plan_id?: string | null;
  }) =>
    requestJson<PlanResponse>("/plan", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  replan: (body: {
    plan_id?: string | null;
    disruption_type: DisruptionType;
    target_id?: string;
    meals: number;
    minutes: number;
    verified: boolean;
    excluded: string[];
    completed?: Record<string, number>;
    new_capacity?: number;
    delay_minutes?: number;
    new_expiry_minutes?: number;
    urgent_ngo_id?: string;
    urgent_meals?: number;
  }) =>
    requestJson<PlanResponse>("/replan", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
