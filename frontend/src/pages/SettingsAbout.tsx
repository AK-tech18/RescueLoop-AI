import { Cpu, Globe, Moon, ShieldCheck, Sun } from "lucide-react";
import { ActionButton, StatusBadge, SurfaceCard } from "@/components/ui";
import type { HealthResponse } from "@/lib/api";

interface SettingsAboutProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  health: HealthResponse | null;
  backendOnline: boolean | null;
}

export function SettingsAbout({
  theme,
  onToggleTheme,
  health,
  backendOnline,
}: SettingsAboutProps) {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        {/* System & Theme */}
        <SurfaceCard className="space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-[#B9F568]" />
            <h2 className="font-display text-lg font-bold">System &amp; Preferences</h2>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Color Theme</p>
              <p className="text-xs text-[var(--text-muted)]">
                Emerald Intelligence dark default or light workspace
              </p>
            </div>
            <ActionButton variant="secondary" onClick={onToggleTheme} className="shrink-0">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === "dark" ? "Switch to Light" : "Switch to Dark"}
            </ActionButton>
          </div>

          <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">Backend Connectivity</span>
              <StatusBadge tone={backendOnline ? "emerald" : "danger"}>
                {backendOnline ? "Connected" : "Offline"}
              </StatusBadge>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">Groq API Key Status</span>
              <StatusBadge tone={health?.groq_configured ? "lime" : "amber"}>
                {health?.groq_configured ? "Configured" : "Fallback Mode"}
              </StatusBadge>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">Configured Groq Model</span>
              <span className="font-semibold">{health?.groq_model ?? "Unknown"}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">OSRM Road Routing</span>
              <StatusBadge tone={health?.osrm_enabled ? "emerald" : "neutral"}>
                {health?.osrm_enabled ? "Enabled (with fallback)" : "Fallback Only"}
              </StatusBadge>
            </div>
          </div>
        </SurfaceCard>

        {/* Architecture & UN SDGs */}
        <SurfaceCard className="space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-[#10B981]" />
            <h2 className="font-display text-lg font-bold">Sustainability &amp; UN SDGs</h2>
          </div>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            RescueLoop AI pairs a 7-agent LangGraph pipeline with OR-Tools CP-SAT constrained
            optimization and SQLite persistence to minimize perishable food waste under real-world
            disruptions.
          </p>
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone="lime">SDG 2 · Zero Hunger</StatusBadge>
            <StatusBadge tone="emerald">SDG 12 · Responsible Consumption</StatusBadge>
            <StatusBadge tone="amber">SDG 13 · Climate Action</StatusBadge>
          </div>
        </SurfaceCard>
      </div>

      {/* Disclosures & Methodology */}
      <SurfaceCard className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#D9B878]" />
          <h3 className="font-display text-base font-bold">
            Responsible AI, Food Safety &amp; Demo Disclosures
          </h3>
        </div>
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--text-muted)]">
          <li>
            <strong>Food Safety Limitation:</strong> AI never certifies food as safe for
            consumption. Dispatch is deterministically blocked unless a human coordinator records
            inspection verification and a valid expiry window.
          </li>
          <li>
            <strong>Demo Data Disclosure:</strong> The pre-seeded Noida wedding donor and NGOs A–D
            are fictional demonstration organizations. No real food dispatch is performed.
          </li>
          <li>
            <strong>Environmental Methodology:</strong> Food weight rescued is estimated at{" "}
            <code>0.4 kg/meal</code> and avoided emissions at <code>2.5 kg CO2e/kg</code> food
            waste diverted. Confirmed deliveries are tracked separately from planned allocations.
          </li>
        </ul>
      </SurfaceCard>
    </div>
  );
}
