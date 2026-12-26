import React, { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from "react-leaflet";
import { AlertTriangle, CheckCircle2, Play, Truck } from "lucide-react";
import { ActionButton, StatusBadge, SurfaceCard } from "@/components/ui";
import { api, type DisruptionRecord, type NgoRecord, type VehicleRecord } from "@/lib/api";
import type { PlanResponse } from "@/types/rescue";

interface LiveOperationsProps {
  activePlan: PlanResponse | null;
  onPlanUpdated: (plan: PlanResponse) => void;
  theme?: "dark" | "light";
}

export function LiveOperations({
  activePlan,
  onPlanUpdated,
  theme = "dark",
}: LiveOperationsProps) {
  const [ngos, setNgos] = useState<NgoRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [disruptions, setDisruptions] = useState<DisruptionRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refreshOps() {
    try {
      const [n, v, d] = await Promise.all([
        api.recipients(),
        api.vehicles(),
        api.disruptions(),
      ]);
      setNgos(n);
      setVehicles(v);
      setDisruptions(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load operations state");
    }
  }

  useEffect(() => {
    refreshOps();
  }, [activePlan?.plan_id]);

  async function launchDefaultPlan() {
    setBusy(true);
    setError("");
    try {
      const res = await api.plan({
        meals: 300,
        minutes: 90,
        verified: true,
        excluded: [],
        previous_plan_id: activePlan?.plan_id ?? null,
      });
      onPlanUpdated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate plan");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelivery(ngoId: string, mealsAllocated: number) {
    if (!activePlan?.plan_id) return;
    setBusy(true);
    setError("");
    try {
      const alreadyDone = activePlan.completed?.[ngoId] ?? 0;
      const remaining = Math.max(0, mealsAllocated - alreadyDone);
      if (remaining <= 0) return;
      const res = await api.confirmDelivery({
        plan_id: activePlan.plan_id,
        ngo_id: ngoId,
        meals_confirmed: remaining,
      });
      onPlanUpdated({ ...activePlan, completed: res.completed });
      await refreshOps();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delivery confirmation failed");
    } finally {
      setBusy(false);
    }
  }

  async function quickReject(ngoId: string) {
    if (!activePlan) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.replan({
        plan_id: activePlan.plan_id,
        disruption_type: "ngo_rejection",
        target_id: ngoId,
        meals: 300,
        minutes: 90,
        verified: true,
        excluded: [ngoId],
        completed: activePlan.completed ?? {},
      });
      onPlanUpdated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Replan failed");
    } finally {
      setBusy(false);
    }
  }

  const donorLat = activePlan?.donor?.lat ?? 28.5706;
  const donorLon = activePlan?.donor?.lon ?? 77.3261;

  const tileUrl =
    theme === "dark"
      ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
  const tileAttribution =
    theme === "dark"
      ? "&copy; OpenStreetMap contributors &copy; CARTO"
      : "&copy; OpenStreetMap contributors";

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Map Hero with Dark/Light Basemap & Legend */}
      <SurfaceCard>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">Live Rescue Operations Map</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Interactive dispatch map with simulated vehicle locations and OSRM / estimated
              fallback routes.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!activePlan && (
              <ActionButton disabled={busy} onClick={launchDefaultPlan}>
                <Play className="h-4 w-4" />
                Generate Active Plan
              </ActionButton>
            )}
            <StatusBadge tone="emerald">
              {activePlan ? `${activePlan.plan_id} · ${activePlan.allocations.length} routes` : "Standby"}
            </StatusBadge>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
          <MapContainer center={[28.57, 77.36]} zoom={12} style={{ height: 420, width: "100%" }}>
            <TileLayer key={theme} attribution={tileAttribution} url={tileUrl} />

            {/* Donor Marker */}
            <CircleMarker
              center={[donorLat, donorLon]}
              radius={11}
              pathOptions={{ color: "#D9B878", fillColor: "#D9B878", fillOpacity: 0.9, weight: 3 }}
            >
              <Popup>
                <strong>Donor Hub</strong>
                <br />
                {activePlan?.donor?.name ?? "Royal Heritage Banquet (Demo Donor)"}
              </Popup>
            </CircleMarker>

            {/* Simulated Vehicle Markers */}
            {vehicles.map((v) => (
              <CircleMarker
                key={v.id}
                center={[v.lat, v.lon]}
                radius={6}
                pathOptions={{ color: "#38BDF8", fillColor: "#38BDF8", fillOpacity: 0.9, weight: 2 }}
              >
                <Popup>
                  <strong>{v.name}</strong> (Simulated Location)
                  <br />
                  Capacity: {v.capacity_meals} Meals · Status: {v.status}
                </Popup>
              </CircleMarker>
            ))}

            {/* NGO Markers & Routes */}
            {ngos.map((ngo) => {
              const alloc = activePlan?.allocations.find((a) => a.id === ngo.id);
              return (
                <React.Fragment key={ngo.id}>
                  <CircleMarker
                    center={[ngo.lat, ngo.lon]}
                    radius={alloc ? 10 : 7}
                    pathOptions={{
                      color: alloc ? "#B9F568" : "#10B981",
                      fillColor: alloc ? "#B9F568" : "#10B981",
                      fillOpacity: alloc ? 0.88 : 0.45,
                      weight: alloc ? 3 : 2,
                    }}
                  >
                    <Popup>
                      <strong>{ngo.name}</strong>
                      <br />
                      Capacity: {ngo.capacity} Meals · Distance: {ngo.km} km
                      {alloc && (
                        <>
                          <br />
                          Allocated: {alloc.meals} Meals · ETA {alloc.eta} min (
                          {alloc.routing_source === "osrm" ? "OSRM Road" : "Estimated Fallback"})
                        </>
                      )}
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
                        color: alloc.routing_source === "osrm" ? "#B9F568" : "#10B981",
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

        {/* Map Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D9B878]" /> Donor Hub
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B9F568]" /> Allocated NGO
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" /> Standby NGO
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" /> Simulated Vehicle
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-[#B9F568]" /> OSRM Road Route
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#10B981]" /> Estimated Fallback
            </span>
          </div>
          <span className="font-medium text-[#D9B878]">Simulated vehicle locations</span>
        </div>
      </SurfaceCard>

      {/* Active Allocations & Fleet / Disruptions */}
      <div className="grid gap-5 lg:grid-cols-12">
        <SurfaceCard className="lg:col-span-7">
          <h3 className="mb-3 font-display text-base font-semibold">
            Active Allocation &amp; Delivery Confirmation
          </h3>
          {!activePlan || activePlan.allocations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-muted)]">
              No active allocations. Click &ldquo;Generate Active Plan&rdquo; above to compute routes.
            </div>
          ) : (
            <div className="space-y-3">
              {activePlan.allocations.map((a) => {
                const done = activePlan.completed?.[a.id] ?? 0;
                const isDone = done >= a.meals;
                const pct = a.meals > 0 ? Math.min(100, Math.round((done / a.meals) * 100)) : 0;
                return (
                  <div
                    key={a.id}
                    className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{a.name}</span>
                          <StatusBadge tone={a.routing_source === "osrm" ? "lime" : "neutral"}>
                            {a.routing_source === "osrm" ? "OSRM Road" : "Estimated Fallback"}
                          </StatusBadge>
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          {a.meals} Meals · ETA {a.eta} min · {a.distance_km ?? a.km} km · {a.vehicle_name}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <ActionButton
                          variant="secondary"
                          disabled={busy || isDone}
                          onClick={() => confirmDelivery(a.id, a.meals)}
                          className="px-3 py-1.5 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                          {isDone ? "Delivered" : "Confirm Delivery"}
                        </ActionButton>
                        <ActionButton
                          variant="danger"
                          disabled={busy}
                          onClick={() => quickReject(a.id)}
                          className="px-3 py-1.5 text-xs"
                        >
                          Reject
                        </ActionButton>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                        <span>Delivery Progress</span>
                        <span>
                          {done}/{a.meals} Meals ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-canvas)]">
                        <div
                          className="h-full bg-[#10B981] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        <div className="space-y-5 lg:col-span-5">
          <SurfaceCard>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-semibold">Rescue Fleet</h3>
                <p className="text-[11px] text-[var(--text-muted)]">Simulated vehicle telemetry</p>
              </div>
              <Truck className="h-4 w-4 text-[#38BDF8]" />
            </div>
            <div className="space-y-2">
              {vehicles.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold">{v.name}</p>
                    <p className="text-[var(--text-muted)]">
                      {v.capacity_meals} Meals cap · {v.speed_kmh} km/h
                    </p>
                  </div>
                  <StatusBadge tone={v.status === "available" ? "emerald" : "danger"}>
                    {v.status}
                  </StatusBadge>
                </div>
              ))}
            </div>
          </SurfaceCard>

          <SurfaceCard>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">Recent Disruption Alerts</h3>
              <AlertTriangle className="h-4 w-4 text-[#D9B878]" />
            </div>
            {disruptions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                No disruptions recorded yet.
              </div>
            ) : (
              <div className="space-y-2">
                {disruptions.slice(0, 3).map((d) => (
                  <div key={d.id} className="rounded-xl border border-[#D9B878]/30 bg-[#D9B878]/10 p-2.5 text-xs">
                    <p className="font-bold uppercase text-[#D9B878]">
                      {d.disruption_type.replace("_", " ")}
                    </p>
                    <p className="mt-0.5 text-[var(--text-muted)]">{d.resolution_summary}</p>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>
      </div>
    </div>
  );
}
