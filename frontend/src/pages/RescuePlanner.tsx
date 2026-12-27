import React, { useState } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from "react-leaflet";
import { CheckCircle2, ShieldAlert, Zap } from "lucide-react";
import { ActionButton, MetricTile, StatusBadge, SurfaceCard } from "@/components/ui";
import { api } from "@/lib/api";
import type { DisruptionType, PlanResponse } from "@/types/rescue";

interface RescuePlannerProps {
  activePlan: PlanResponse | null;
  onPlanUpdated: (plan: PlanResponse) => void;
}

export function RescuePlanner({ activePlan, onPlanUpdated }: RescuePlannerProps) {
  const [meals, setMeals] = useState(300);
  const [minutes, setMinutes] = useState(90);
  const [verified, setVerified] = useState(false);
  const [before, setBefore] = useState<PlanResponse | null>(null);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [completed, setCompleted] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function runPlan(ex: string[] = [], comp: Record<string, number> = completed) {
    setBusy(true);
    setError("");
    try {
      const data = await api.plan({
        meals,
        minutes,
        verified,
        excluded: ex,
        completed: comp,
        previous_plan_id: activePlan?.plan_id ?? null,
      });
      setBefore(activePlan);
      onPlanUpdated(data);
      setExcluded(ex);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function triggerDisruption(type: DisruptionType, targetId?: string) {
    setBusy(true);
    setError("");
    try {
      const nextExcluded =
        type === "ngo_rejection" && targetId && !excluded.includes(targetId)
          ? [...excluded, targetId]
          : excluded;
      const data = await api.replan({
        plan_id: activePlan?.plan_id ?? null,
        disruption_type: type,
        target_id: targetId,
        meals,
        minutes,
        verified: true,
        excluded: nextExcluded,
        completed,
        new_capacity: type === "capacity_reduction" ? 50 : undefined,
        delay_minutes: type === "delivery_delay" ? 30 : undefined,
        new_expiry_minutes: type === "expiry_constraint" ? 25 : undefined,
        urgent_ngo_id: type === "urgent_requirement" ? "D" : undefined,
        urgent_meals: type === "urgent_requirement" ? 100 : undefined,
      });
      setVerified(true);
      setBefore(activePlan);
      setExcluded(nextExcluded);
      onPlanUpdated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmPartialDelivery(ngoId: string, allocatedMeals: number) {
    if (!activePlan?.plan_id) return;
    setBusy(true);
    setError("");
    try {
      const qty = Math.max(1, Math.floor(allocatedMeals / 2));
      const res = await api.confirmDelivery({
        plan_id: activePlan.plan_id,
        ngo_id: ngoId,
        meals_confirmed: qty,
      });
      setCompleted(res.completed);
      onPlanUpdated({ ...activePlan, completed: res.completed });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const plannedTotal = activePlan?.allocations.reduce((a, n) => a + n.meals, 0) ?? 0;
  const confirmedTotal = Object.values(activePlan?.completed ?? completed).reduce(
    (a, b) => a + b,
    0
  );
  const donorLat = activePlan?.donor?.lat ?? 28.5706;
  const donorLon = activePlan?.donor?.lon ?? 77.3261;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile label="Available Meals" value={meals} />
        <MetricTile label="Planned Meals" value={plannedTotal} accent="lime" />
        <MetricTile
          label="Unallocated"
          value={activePlan?.unallocated ?? meals}
          accent="amber"
        />
        <MetricTile label="Confirmed Delivered" value={confirmedTotal} accent="emerald" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard>
          <h2 className="font-display text-lg font-semibold">New Rescue Plan</h2>
          <div className="mt-4 space-y-4">
            <label className="block text-sm">
              <span className="text-[var(--text-muted)]">Surplus meals</span>
              <input
                type="number"
                min={1}
                value={meals}
                onChange={(e) => setMeals(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#B9F568]"
              />
            </label>

            <label className="block text-sm">
              <span className="text-[var(--text-muted)]">Declared delivery deadline (minutes)</span>
              <input
                type="number"
                min={0}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#B9F568]"
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={verified}
                onChange={(e) => setVerified(e.target.checked)}
                className="h-4 w-4 accent-[#B9F568]"
              />
              <span>Simulate human safety verification (mandatory)</span>
            </label>

            <div className="flex flex-wrap gap-2.5">
              <ActionButton disabled={busy} onClick={() => runPlan([], completed)}>
                {busy ? "Planning…" : "Generate rescue plan"}
              </ActionButton>
              <ActionButton
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setExcluded([]);
                  setCompleted({});
                  runPlan([], {});
                }}
              >
                Reset exclusions
              </ActionButton>
            </div>

            {error && (
              <p role="alert" className="text-sm text-red-400">
                {error}
              </p>
            )}
            <p className="text-xs text-[var(--text-muted)]">
              AI does not certify food safety. All organizations and deliveries are simulated.
            </p>
          </div>
        </SurfaceCard>

        <SurfaceCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Rescue Network Map</h2>
            <StatusBadge tone="neutral">OpenStreetMap</StatusBadge>
          </div>
          <div className="h-[260px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] sm:h-[300px] lg:h-[320px] 2xl:h-[380px]">
            <MapContainer center={[28.57, 77.36]} zoom={12} style={{ height: "100%", width: "100%" }}>
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <CircleMarker
                center={[donorLat, donorLon]}
                radius={9}
                pathOptions={{ color: "#D9B878", fillColor: "#D9B878", fillOpacity: 0.9 }}
              >
                <Popup>{activePlan?.donor?.name ?? "Demo donor"}</Popup>
              </CircleMarker>
              {activePlan?.allocations.map((n) => (
                <React.Fragment key={n.id}>
                  <CircleMarker
                    center={[n.lat, n.lon]}
                    radius={8}
                    pathOptions={{ color: "#B9F568", fillColor: "#B9F568", fillOpacity: 0.85 }}
                  >
                    <Popup>
                      {n.name}: {n.meals} meals
                    </Popup>
                  </CircleMarker>
                  <Polyline
                    positions={
                      n.route_geometry?.length
                        ? n.route_geometry
                        : [
                            [donorLat, donorLon],
                            [n.lat, n.lon],
                          ]
                    }
                    pathOptions={{
                      dashArray: n.routing_source === "osrm" ? undefined : "5 8",
                      color: "#B9F568",
                    }}
                  />
                </React.Fragment>
              ))}
            </MapContainer>
          </div>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Illustrative straight lines unless OSRM road route is active.
          </p>
        </SurfaceCard>
      </div>

      {/* Disruption Simulation Bar */}
      <SurfaceCard>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-[#D9B878]" />
            <h3 className="font-display text-base font-semibold">
              Dynamic Replanning Disruption Simulator (6 Scenarios)
            </h3>
          </div>
          <StatusBadge tone="amber">Preserves completed deliveries</StatusBadge>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <ActionButton
            variant="secondary"
            disabled={busy}
            onClick={() => triggerDisruption("ngo_rejection", "B")}
          >
            NGO B Rejection
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={busy}
            onClick={() => triggerDisruption("capacity_reduction", "B")}
          >
            NGO B Capacity Drop (50)
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={busy}
            onClick={() => triggerDisruption("delivery_delay")}
          >
            +30m Delivery Delay
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={busy}
            onClick={() => triggerDisruption("vehicle_breakdown", "V1")}
          >
            Vehicle V1 Breakdown
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={busy}
            onClick={() => triggerDisruption("expiry_constraint")}
          >
            Expiry Tightened (25m)
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={busy}
            onClick={() => triggerDisruption("urgent_requirement")}
          >
            Urgent Request (NGO D)
          </ActionButton>
        </div>
      </SurfaceCard>

      {/* Allocation Plan & Agent Activity */}
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Allocation Plan</h2>
            {activePlan?.blocked && (
              <StatusBadge tone="danger">
                <ShieldAlert className="h-3.5 w-3.5" />
                Dispatch Blocked
              </StatusBadge>
            )}
          </div>

          {!activePlan ? (
            <p className="text-sm text-[var(--text-muted)]">Generate a plan to begin.</p>
          ) : activePlan.allocations.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">
              No allocations produced. Verify safety check and delivery deadline.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {activePlan.allocations.map((n) => (
                <div key={n.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold">{n.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {n.meals} meals · est. {n.eta} min · {n.vehicle_name ?? "Assigned"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <ActionButton
                      variant="ghost"
                      disabled={busy}
                      onClick={() => confirmPartialDelivery(n.id, n.meals)}
                      className="px-2.5 py-1.5 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                      Confirm 50%
                    </ActionButton>
                    <ActionButton
                      variant="danger"
                      disabled={busy}
                      onClick={() => triggerDisruption("ngo_rejection", n.id)}
                      className="px-2.5 py-1.5 text-xs"
                    >
                      Simulate rejection
                    </ActionButton>
                  </div>
                </div>
              ))}
            </div>
          )}

          {before && (
            <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3 text-xs text-[var(--text-muted)]">
              <strong className="text-[var(--text-primary)]">Previous plan:</strong>{" "}
              {before.allocations.map((n) => `${n.id}: ${n.meals}`).join(" · ") || "None"}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Agent Activity</h2>
            {activePlan && (
              <StatusBadge tone={activePlan.mode.includes("Groq") ? "lime" : "neutral"}>
                {activePlan.mode}
              </StatusBadge>
            )}
          </div>

          {!activePlan ? (
            <p className="text-sm text-[var(--text-muted)]">
              Agent logs will appear here after running a rescue plan.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {activePlan.logs.map((l, i) => (
                  <div key={i} className="border-l-2 border-[#10B981] pl-3">
                    <p className="text-xs font-semibold">
                      {l.agent ? `${l.agent} · ` : ""}
                      <span className="text-[#B9F568]">{l.tool}</span>
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">{l.detail}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 p-3 text-sm">
                {activePlan.summary}
              </div>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
