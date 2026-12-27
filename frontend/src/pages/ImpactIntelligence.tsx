import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Leaf, PackageCheck, RefreshCw, ShieldCheck } from "lucide-react";
import { ActionButton, MetricTile, StatusBadge, SurfaceCard } from "@/components/ui";
import { api, type ImpactResponse } from "@/lib/api";

export function ImpactIntelligence() {
  const [impact, setImpact] = useState<ImpactResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadImpact() {
    setLoading(true);
    setError("");
    try {
      setImpact(await api.impact());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load impact analytics");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadImpact();
  }, []);

  return (
    <div className="space-y-5">
      <SurfaceCard className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold">Impact Intelligence</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Computed directly from SQLite plans and confirmed deliveries. Estimates are clearly
            separated from measured deliveries.
          </p>
        </div>
        <ActionButton variant="secondary" onClick={loadImpact} disabled={loading}>
          <RefreshCw className="h-4 w-4" />
          Refresh Metrics
        </ActionButton>
      </SurfaceCard>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile
          label="Confirmed Delivered"
          value={loading ? "…" : impact?.confirmed_meals_delivered ?? 0}
          sublabel="Measured via delivery confirmation"
          accent="emerald"
          icon={<PackageCheck className="h-4 w-4 text-[#10B981]" />}
        />
        <MetricTile
          label="Latest Planned"
          value={loading ? "…" : impact?.latest_planned_meals ?? 0}
          sublabel={`${impact?.completion_rate_pct ?? 0}% completion rate`}
          accent="lime"
          icon={<ShieldCheck className="h-4 w-4 text-[#B9F568]" />}
        />
        <MetricTile
          label="Food Diverted (Est.)"
          value={loading ? "…" : `${impact?.estimated_food_kg_diverted ?? 0} kg`}
          sublabel="0.4 kg/meal standard factor"
          accent="amber"
          icon={<Leaf className="h-4 w-4 text-[#D9B878]" />}
        />
        <MetricTile
          label="CO2e Avoided (Est.)"
          value={loading ? "…" : `${impact?.estimated_co2e_kg_avoided ?? 0} kg`}
          sublabel={`${impact?.total_disruptions ?? 0} disruptions recovered`}
          accent="lime"
          icon={<Leaf className="h-4 w-4 text-[#B9F568]" />}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* NGO Planned vs Delivered */}
        <SurfaceCard className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold">
              NGO Contribution: Planned vs. Confirmed Delivered
            </h3>
            <StatusBadge tone="emerald">Live DB</StatusBadge>
          </div>
          {!impact || impact.ngo_breakdown.length === 0 ? (
            <p className="py-12 text-center text-sm text-[var(--text-muted)]">
              No active rescue plan allocations recorded yet. Run a plan to populate NGO metrics.
            </p>
          ) : (
            <div className="h-64 w-full min-w-0 xl:h-72 2xl:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={impact.ngo_breakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#294239" />
                  <XAxis dataKey="ngo_id" stroke="#A0BCAC" fontSize={12} />
                  <YAxis stroke="#A0BCAC" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#12271E",
                      borderColor: "#294239",
                      color: "#EDF4E9",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="planned" name="Planned Meals" fill="#B9F568" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="delivered"
                    name="Confirmed Delivered"
                    fill="#10B981"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SurfaceCard>

        {/* Plan Recovery Snapshots */}
        <SurfaceCard className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold">
              Plan &amp; Replanning Recovery Snapshots
            </h3>
            <StatusBadge tone="amber">{impact?.total_plans ?? 0} Plans</StatusBadge>
          </div>
          {!impact || impact.plan_snapshots.length === 0 ? (
            <p className="py-12 text-center text-sm text-[var(--text-muted)]">
              No plan history yet. Trigger initial &amp; replanned runs to compare recovery.
            </p>
          ) : (
            <div className="h-64 w-full min-w-0 xl:h-72 2xl:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={impact.plan_snapshots}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#294239" />
                  <XAxis dataKey="plan_id" stroke="#A0BCAC" fontSize={10} />
                  <YAxis stroke="#A0BCAC" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#12271E",
                      borderColor: "#294239",
                      color: "#EDF4E9",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="allocated" name="Allocated" fill="#10B981" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="unallocated"
                    name="Unallocated"
                    fill="#D9B878"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
