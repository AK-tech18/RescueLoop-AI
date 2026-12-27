import React, { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from "react-leaflet";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Building2,
  PackageCheck,
  Play,
  RefreshCw,
  RotateCcw,
  Truck,
} from "lucide-react";
import {
  ActionButton,
  MetricTile,
  StatusBadge,
  SurfaceCard,
} from "@/components/ui";
import {
  api,
  type DisruptionRecord,
  type DonationRecord,
  type NgoRecord,
  type PlanSummaryRecord,
  type VehicleRecord,
} from "@/lib/api";
import type { PlanResponse } from "@/types/rescue";

interface OperationsDashboardProps {
  activePlan: PlanResponse | null;
  onPlanUpdated: (plan: PlanResponse) => void;
  onOpenPlanner: () => void;
}

export function OperationsDashboard({
  activePlan,
  onPlanUpdated,
  onOpenPlanner,
}: OperationsDashboardProps) {
  const [ngos, setNgos] = useState<NgoRecord[]>([]);
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [plans, setPlans] = useState<PlanSummaryRecord[]>([]);
  const [disruptions, setDisruptions] = useState<DisruptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState("");

  async function loadBackendState() {
    setLoading(true);
    setError("");
    try {
      const [ngoList, donationList, vehicleList, planList, disruptionList] = await Promise.all([
        api.recipients(),
        api.donations(),
        api.vehicles(),
        api.plans(),
        api.disruptions(),
      ]);
      setNgos(ngoList);
      setDonations(donationList);
      setVehicles(vehicleList);
      setPlans(planList);
      setDisruptions(disruptionList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load backend operations data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBackendState();
  }, [activePlan?.plan_id]);

  async function handleRunNoidaDemo() {
    setBusyAction(true);
    setError("");
    try {
      const plan = await api.plan({
        meals: 300,
        minutes: 90,
        verified: true,
        excluded: [],
        previous_plan_id: activePlan?.plan_id ?? null,
      });
      onPlanUpdated(plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run Noida demo plan.");
    } finally {
      setBusyAction(false);
    }
  }

  async function handleResetDemo() {
    setBusyAction(true);
    setError("");
    try {
      await api.resetDemo();
      await loadBackendState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset demo workspace.");
    } finally {
      setBusyAction(false);
    }
  }

  const totalSurplusMeals = donations.reduce((sum, d) => sum + d.meals_available, 0);
  const latestPlan = plans[0];
  const plannedMeals =
    activePlan?.allocations.reduce((sum, a) => sum + a.meals, 0) ??
    latestPlan?.allocated_meals ??
    0;
  const activeNgoCount = ngos.filter((n) => n.active).length;
  const availableVehicles = vehicles.filter((v) => v.status === "available").length;
  const donorLat = activePlan?.donor?.lat ?? 28.5706;
  const donorLon = activePlan?.donor?.lon ?? 77.3261;

  return (
    <div className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      {/* Map-First Asymmetric Layout */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Map Hero (8 cols on xl) */}
        <SurfaceCard className="min-w-0 xl:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold">
                Live Rescue Network Map (Noida Sector 18 Hub)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {activePlan
                  ? `Showing active plan ${activePlan.plan_id} (${activePlan.allocations.length} routes)`
                  : "Showing registered demo NGOs; run a rescue plan to compute routes."}
              </p>
            </div>
            <StatusBadge tone={activePlan ? "lime" : "neutral"}>
              {activePlan ? activePlan.mode : "Awaiting Plan"}
            </StatusBadge>
          </div>

          <div className="h-[280px] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] sm:h-[320px] lg:h-[360px] xl:h-[390px] 2xl:h-[440px]">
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
                <Popup>{activePlan?.donor?.name ?? "Royal Heritage Banquet (Demo Donor)"}</Popup>
              </CircleMarker>

              {ngos.map((ngo) => {
                const alloc = activePlan?.allocations.find((a) => a.id === ngo.id);
                return (
                  <React.Fragment key={ngo.id}>
                    <CircleMarker
                      center={[ngo.lat, ngo.lon]}
                      radius={alloc ? 9 : 6}
                      pathOptions={{
                        color: alloc ? "#B9F568" : "#10B981",
                        fillColor: alloc ? "#B9F568" : "#10B981",
                        fillOpacity: alloc ? 0.85 : 0.45,
                      }}
                    >
                      <Popup>
                        <strong>{ngo.name}</strong>
                        <br />
                        Capacity: {ngo.capacity} meals · {ngo.km} km
                        {alloc ? ` · Allocated: ${alloc.meals} meals (${alloc.eta} min)` : ""}
                      </Popup>
                    </CircleMarker>
                    {alloc && (
                      <Polyline
                        positions={
                          alloc.route_geometry?.length
                            ? alloc.route_geometry
                            : [
                                [donorLat, donorLon],
                                [ngo.lat, ngo.lon],
                              ]
                        }
                        pathOptions={{
                          color: "#B9F568",
                          weight: 3,
                          dashArray: alloc.routing_source === "osrm" ? undefined : "6 6",
                        }}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </MapContainer>
          </div>
        </SurfaceCard>

        {/* Right Operations Column (4 cols on xl) */}
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2">
            <MetricTile
              label="Surplus Pool"
              value={loading ? "…" : totalSurplusMeals}
              sublabel="Meals available"
              icon={<PackageCheck className="h-4 w-4 text-[#B9F568]" />}
            />
            <MetricTile
              label="Planned"
              value={loading ? "…" : plannedMeals}
              sublabel="OR-Tools allocated"
              accent="lime"
              icon={<ArrowUpRight className="h-4 w-4 text-[#B9F568]" />}
            />
            <MetricTile
              label="Active NGOs"
              value={loading ? "…" : activeNgoCount}
              sublabel="Verified recipients"
              accent="emerald"
              icon={<Building2 className="h-4 w-4 text-[#10B981]" />}
            />
            <MetricTile
              label="Fleet Ready"
              value={loading ? "…" : `${availableVehicles}/${vehicles.length}`}
              sublabel="Rescue vehicles"
              accent="amber"
              icon={<Truck className="h-4 w-4 text-[#D9B878]" />}
            />
          </div>

          <SurfaceCard className="flex-1">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Quick Actions
            </h3>
            <div className="mt-3 space-y-2.5">
              <ActionButton
                onClick={handleRunNoidaDemo}
                disabled={busyAction}
                className="w-full justify-between"
              >
                <span>{busyAction ? "Running Solver…" : "Run Noida 300-Meal Demo"}</span>
                <Play className="h-4 w-4" />
              </ActionButton>

              <ActionButton
                variant="secondary"
                onClick={onOpenPlanner}
                className="w-full justify-between"
              >
                <span>Open Full Rescue Planner</span>
                <ArrowUpRight className="h-4 w-4" />
              </ActionButton>

              <div className="grid grid-cols-2 gap-2">
                <ActionButton variant="ghost" onClick={loadBackendState} disabled={loading}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </ActionButton>
                <ActionButton variant="ghost" onClick={handleResetDemo} disabled={busyAction}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Demo
                </ActionButton>
              </div>
            </div>
          </SurfaceCard>
        </div>
      </div>

      {/* Lower Operations Grid */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {/* NGO Network Overview */}
        <SurfaceCard className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">NGO Network</h3>
            <StatusBadge tone="emerald">{ngos.length} Registered</StatusBadge>
          </div>
          <div className="space-y-2.5">
            {ngos.map((ngo) => (
              <div
                key={ngo.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-semibold">{ngo.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {ngo.km} km · Priority {ngo.priority_score}/10
                  </p>
                </div>
                <StatusBadge tone="neutral">{ngo.capacity} cap</StatusBadge>
              </div>
            ))}
          </div>
        </SurfaceCard>

        {/* Rescue Activity & Disruption Alerts */}
        <SurfaceCard>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">Disruption Alerts &amp; Plans</h3>
            <AlertTriangle className="h-4 w-4 text-[#D9B878]" />
          </div>
          <div className="space-y-2.5">
            {disruptions.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No disruptions logged yet. Trigger one from the Rescue Planner to watch autonomous
                replanning.
              </p>
            ) : (
              disruptions.slice(0, 3).map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-[#D9B878]/30 bg-[#D9B878]/10 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#D9B878]">
                      {d.disruption_type.replace("_", " ")}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">{d.target_id ?? "System"}</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-primary)]">{d.resolution_summary}</p>
                </div>
              ))
            )}

            {plans.slice(0, 2).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs"
              >
                <span className="font-medium">{p.id}</span>
                <span className="text-[var(--text-muted)]">
                  {p.allocated_meals}/{p.total_meals} meals · {p.status}
                </span>
              </div>
            ))}
          </div>
        </SurfaceCard>

        {/* AI Agent Activity */}
        <SurfaceCard>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">AI Agent Activity</h3>
            <Bot className="h-4 w-4 text-[#B9F568]" />
          </div>
          {!activePlan ? (
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              Run the Noida 300-Meal Demo or generate a plan in Rescue Planner to inspect live
              7-agent LangGraph execution logs and Groq/OR-Tools decisions.
            </p>
          ) : (
            <div className="space-y-2.5">
              <StatusBadge tone={activePlan.mode.includes("Groq") ? "lime" : "neutral"}>
                {activePlan.mode}
              </StatusBadge>
              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {activePlan.logs.map((log, idx) => (
                  <div
                    key={idx}
                    className="border-l-2 border-[#10B981] pl-3 text-xs"
                  >
                    <p className="font-semibold text-[var(--text-primary)]">
                      {log.agent ?? "Agent"} · <span className="text-[#B9F568]">{log.tool}</span>
                    </p>
                    <p className="text-[var(--text-muted)]">{log.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
