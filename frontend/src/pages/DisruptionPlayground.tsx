import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Play,
  RefreshCw,
  RotateCcw,
  TimerOff,
  TrendingDown,
  UserX,
  Wrench,
} from "lucide-react";
import { ActionButton, MetricTile, StatusBadge, SurfaceCard } from "@/components/ui";
import { api } from "@/lib/api";
import type { DisruptionType, PlanResponse } from "@/types/rescue";

interface DisruptionPlaygroundProps {
  activePlan: PlanResponse | null;
  onPlanUpdated: (plan: PlanResponse) => void;
}

const DISRUPTION_OPTIONS: {
  type: DisruptionType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultTarget?: string;
}[] = [
  {
    type: "ngo_rejection",
    label: "NGO Rejection",
    desc: "Community Table (NGO B) rejects delivery; OR-Tools redistributes remaining meals.",
    icon: UserX,
    defaultTarget: "B",
  },
  {
    type: "capacity_reduction",
    label: "Capacity Reduction",
    desc: "NGO B storage drops to 50 Meals; excess is reallocated to A, C, D.",
    icon: TrendingDown,
    defaultTarget: "B",
  },
  {
    type: "delivery_delay",
    label: "Delivery Delay (+45 min)",
    desc: "Traffic adds 45 min; far NGOs exceeding the 90-min deadline are dropped.",
    icon: Clock,
  },
  {
    type: "vehicle_breakdown",
    label: "Vehicle Breakdown",
    desc: "Van V1 (180 Meals cap) breaks down; fleet capacity constrains remaining allocation.",
    icon: Wrench,
    defaultTarget: "V1",
  },
  {
    type: "expiry_constraint",
    label: "Food Expiry Tightened (25 min)",
    desc: "Safety window tightens to 25 min; only closest reachable NGOs remain valid.",
    icon: TimerOff,
  },
  {
    type: "urgent_requirement",
    label: "Urgent Requirement (NGO D)",
    desc: "Open Hands (NGO D) flags urgent 100-Meal need; solver prioritizes NGO D.",
    icon: AlertOctagon,
    defaultTarget: "D",
  },
];

export function DisruptionPlayground({
  activePlan,
  onPlanUpdated,
}: DisruptionPlaygroundProps) {
  const [initialPlan, setInitialPlan] = useState<PlanResponse | null>(null);
  const [replanned, setReplanned] = useState<PlanResponse | null>(null);
  const [completed, setCompleted] = useState<Record<string, number>>({});
  const [excluded, setExcluded] = useState<string[]>([]);
  const [selectedDisruption, setSelectedDisruption] = useState<DisruptionType>("ngo_rejection");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirmedTotal = Object.values(completed).reduce((a, b) => a + b, 0);
  const currentStep = replanned ? 4 : confirmedTotal > 0 ? 3 : initialPlan ? 2 : 1;

  async function handleReset() {
    setBusy(true);
    setError("");
    try {
      await api.resetDemo();
      setInitialPlan(null);
      setReplanned(null);
      setCompleted({});
      setExcluded([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateInitial() {
    setBusy(true);
    setError("");
    try {
      const plan = await api.plan({
        meals: 300,
        minutes: 90,
        verified: true,
        excluded: [],
      });
      setInitialPlan(plan);
      setReplanned(null);
      setCompleted({});
      setExcluded([]);
      onPlanUpdated(plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate initial plan");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDeliveryA() {
    const base = replanned ?? initialPlan ?? activePlan;
    if (!base?.plan_id) return;
    setBusy(true);
    setError("");
    try {
      const allocA = base.allocations.find((a) => a.id === "A");
      const qty = allocA ? Math.min(60, allocA.meals) : 60;
      const res = await api.confirmDelivery({
        plan_id: base.plan_id,
        ngo_id: "A",
        meals_confirmed: qty,
      });
      setCompleted(res.completed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm delivery");
    } finally {
      setBusy(false);
    }
  }

  async function handleTriggerDisruption() {
    const base = initialPlan ?? activePlan;
    if (!base) {
      setError("Generate the initial 300-Meal plan first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const opt = DISRUPTION_OPTIONS.find((o) => o.type === selectedDisruption)!;
      const nextExcluded =
        selectedDisruption === "ngo_rejection" && opt.defaultTarget && !excluded.includes(opt.defaultTarget)
          ? [...excluded, opt.defaultTarget]
          : excluded;

      const res = await api.replan({
        plan_id: base.plan_id,
        disruption_type: selectedDisruption,
        target_id: opt.defaultTarget,
        meals: 300,
        minutes: 90,
        verified: true,
        excluded: nextExcluded,
        completed,
        new_capacity: selectedDisruption === "capacity_reduction" ? 50 : undefined,
        delay_minutes: selectedDisruption === "delivery_delay" ? 45 : undefined,
        new_expiry_minutes: selectedDisruption === "expiry_constraint" ? 25 : undefined,
        urgent_ngo_id: selectedDisruption === "urgent_requirement" ? "D" : undefined,
        urgent_meals: selectedDisruption === "urgent_requirement" ? 100 : undefined,
      });
      setExcluded(nextExcluded);
      setReplanned(res);
      onPlanUpdated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Replanning failed");
    } finally {
      setBusy(false);
    }
  }

  const currentViewPlan = replanned ?? initialPlan ?? activePlan;
  const plannedTotal = currentViewPlan?.allocations.reduce((a, b) => a + b.meals, 0) ?? 0;

  const steps = [
    { num: 1, title: "Reset Demo", done: currentStep > 1 },
    { num: 2, title: "Initial 300-Meal Plan", done: Boolean(initialPlan) },
    { num: 3, title: "Confirm 60 Meals (NGO A)", done: confirmedTotal > 0 },
    { num: 4, title: "Trigger Disruption & Replan", done: Boolean(replanned) },
  ];

  return (
    <div className="space-y-5">
      {/* Guided Step-Progress Header */}
      <SurfaceCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <StatusBadge tone="lime" className="mb-2">
              Noida Wedding Scenario · 300 Surplus Meals
            </StatusBadge>
            <h2 className="font-display text-xl font-bold">
              Interactive Dynamic Replanning Playground
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <ActionButton variant="ghost" disabled={busy} onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
              Reset Demo
            </ActionButton>
            <ActionButton disabled={busy} onClick={handleGenerateInitial}>
              <Play className="h-4 w-4" />
              Generate Initial Plan
            </ActionButton>
            <ActionButton
              variant="secondary"
              disabled={busy || !initialPlan}
              onClick={handleConfirmDeliveryA}
            >
              <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
              Confirm 60 Meals (NGO A)
            </ActionButton>
          </div>
        </div>

        {/* Step Progress Indicator */}
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((s) => {
            const isCurrent = currentStep === s.num && !s.done;
            return (
              <div
                key={s.num}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium ${
                  s.done
                    ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#EDF4E9]"
                    : isCurrent
                      ? "border-[#B9F568]/60 bg-[#B9F568]/10 text-[#B9F568]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 text-[var(--text-muted)]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    s.done
                      ? "bg-[#10B981] text-[#081510]"
                      : isCurrent
                        ? "bg-[#B9F568] text-[#081510]"
                        : "bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  {s.num}
                </span>
                <span className="truncate">{s.title}</span>
              </div>
            );
          })}
        </div>
      </SurfaceCard>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile label="Surplus Pool" value="300 Meals" />
        <MetricTile
          label="Preserved Delivered"
          value={`${confirmedTotal} Meals`}
          sublabel="Protected during replanning"
          accent="emerald"
        />
        <MetricTile
          label="Active Planned"
          value={`${plannedTotal} Meals`}
          sublabel="OR-Tools optimized"
          accent="lime"
        />
        <MetricTile
          label="Unallocated"
          value={`${currentViewPlan?.unallocated ?? 300} Meals`}
          sublabel="Capacity or deadline constrained"
          accent="amber"
        />
      </div>

      {/* 6 Disruption Selector + Trigger */}
      <SurfaceCard>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#D9B878]" />
            <h3 className="font-display text-base font-semibold">
              Select Disruption Scenario &amp; Trigger Autonomous Replan
            </h3>
          </div>
          <ActionButton disabled={busy || !initialPlan} onClick={handleTriggerDisruption}>
            <RefreshCw className="h-4 w-4" />
            {busy ? "Replanning…" : "Trigger Replan"}
          </ActionButton>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DISRUPTION_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = selectedDisruption === opt.type;
            return (
              <button
                key={opt.type}
                type="button"
                onClick={() => setSelectedDisruption(opt.type)}
                className={`rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? "border-[#D9B878] bg-[#D9B878]/10"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 hover:border-[#10B981]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="font-display text-sm font-semibold">{opt.label}</p>
                  <Icon className={`h-4 w-4 ${active ? "text-[#D9B878]" : "text-[var(--text-muted)]"}`} />
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </SurfaceCard>

      {/* Before / After Comparison with Animated Horizontal Bars */}
      <div className="grid gap-5 lg:grid-cols-2">
        <SurfaceCard>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">Before Disruption (Baseline)</h3>
            <StatusBadge tone="neutral">{initialPlan?.plan_id ?? "Not run"}</StatusBadge>
          </div>
          {!initialPlan ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-muted)]">
              Click &ldquo;Generate Initial Plan&rdquo; to compute the 300-Meal baseline.
            </div>
          ) : (
            <div className="space-y-3">
              {initialPlan.allocations.map((a) => {
                const pct = Math.min(100, Math.round((a.meals / 150) * 100));
                return (
                  <div key={a.id} className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{a.name}</span>
                      <span className="font-display font-bold text-[#EDF4E9]">{a.meals} Meals</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.45 }}
                        className="h-full bg-[#10B981]"
                      />
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      ETA {a.eta} min · {a.vehicle_name}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>

        <SurfaceCard>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">After Autonomous Replanning</h3>
            <StatusBadge tone={replanned ? "lime" : "neutral"}>
              {replanned?.plan_id ?? "Awaiting disruption"}
            </StatusBadge>
          </div>
          {!replanned ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-muted)]">
              Select a disruption scenario and click &ldquo;Trigger Replan&rdquo; to inspect
              recalculated OR-Tools allocations.
            </div>
          ) : (
            <div className="space-y-3">
              {replanned.before_after?.deltas?.map((d) => {
                const isReduced = d.delta < 0;
                const isGained = d.delta > 0;
                const afterPct = Math.min(100, Math.round((d.after_meals / 150) * 100));
                const preservedForNgo = completed[d.ngo_id] ?? 0;

                return (
                  <div
                    key={d.ngo_id}
                    className={`space-y-1.5 rounded-xl border p-3 text-sm ${
                      isReduced
                        ? "border-red-500/40 bg-red-500/10"
                        : isGained
                          ? "border-[#B9F568]/40 bg-[#B9F568]/10"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="font-display font-bold">NGO {d.ngo_id}</span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {d.before_meals} <ArrowRight className="inline h-3 w-3" /> {d.after_meals} Meals
                        </span>
                        {preservedForNgo > 0 && (
                          <StatusBadge tone="emerald" className="text-[10px]">
                            {preservedForNgo} Meals Preserved
                          </StatusBadge>
                        )}
                      </div>
                      <StatusBadge tone={isReduced ? "danger" : isGained ? "lime" : "neutral"}>
                        {d.delta > 0 ? `+${d.delta}` : d.delta} Meals
                      </StatusBadge>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-canvas)]/70">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${afterPct}%` }}
                        transition={{ duration: 0.45 }}
                        className={`h-full ${
                          isReduced ? "bg-red-400" : isGained ? "bg-[#B9F568]" : "bg-[#10B981]"
                        }`}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3.5 text-xs leading-relaxed">
                <p className="font-display font-bold text-[#B9F568]">
                  Recovery Outcome ({replanned.solver_status})
                </p>
                <p className="mt-1 text-[var(--text-primary)]">{replanned.summary}</p>
              </div>
            </div>
          )}
        </SurfaceCard>
      </div>
    </div>
  );
}
