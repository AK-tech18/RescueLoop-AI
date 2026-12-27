import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Bot,
  ChevronDown,
  ChevronRight,
  Cpu,
  GitBranch,
  Leaf,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { ActionButton, StatusBadge, SurfaceCard } from "@/components/ui";
import { api } from "@/lib/api";
import type { AgentLogItem, PlanResponse } from "@/types/rescue";

interface CommandCenterProps {
  activePlan: PlanResponse | null;
  onPlanUpdated: (plan: PlanResponse) => void;
}

const PIPELINE_NODES = [
  { id: "Supervisor Agent", label: "Supervisor", step: "01", sub: "Groq / Fallback", icon: Cpu },
  { id: "Food Safety Agent", label: "Food Safety", step: "02", sub: "Human Gate", icon: ShieldCheck },
  { id: "NGO Demand Matching Agent", label: "NGO Match", step: "03", sub: "Capacity & Fit", icon: Activity },
  { id: "Logistics Agent", label: "Logistics", step: "04", sub: "OSRM / Fleet", icon: Truck },
  { id: "Allocation Agent", label: "Allocation", step: "05", sub: "OR-Tools CP-SAT", icon: GitBranch },
  { id: "Dynamic Replanning Agent", label: "Replanning", step: "06", sub: "Diffs & Recovery", icon: RefreshCw },
  { id: "Impact Analysis Agent", label: "Impact", step: "07", sub: "Metrics & Summary", icon: Leaf },
];

type NodeVisualState = "idle" | "running" | "completed" | "blocked" | "fallback";

function formatFieldLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatReadableValue(value: unknown): string {
  if (value === null || value === undefined) return "None";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : value.toFixed(2);
  if (typeof value === "string") return value.trim() || "—";
  if (Array.isArray(value)) {
    if (value.length === 0) return "None (0 items)";
    const allPrimitives = value.every(
      (item) => item === null || ["string", "number", "boolean"].includes(typeof item)
    );
    if (allPrimitives) return value.map((item) => formatReadableValue(item)).join(", ");
    return `${value.length} item${value.length === 1 ? "" : "s"}`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "None";
    return entries
      .slice(0, 4)
      .map(([k, v]) => `${formatFieldLabel(k)}: ${formatReadableValue(v)}`)
      .join(" · ");
  }
  return String(value);
}

function ReadableKeyValuePanel({
  title,
  data,
  accentClass = "text-[var(--text-primary)]",
}: {
  title: string;
  data: unknown;
  accentClass?: string;
}) {
  const entries =
    data && typeof data === "object" && !Array.isArray(data)
      ? Object.entries(data as Record<string, unknown>)
      : [];

  return (
    <div className="min-w-0 rounded-lg border border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)]/70 p-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        {title}
      </p>
      {entries.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">No fields recorded.</p>
      ) : (
        <dl className="space-y-1.5 text-xs">
          {entries.map(([key, value]) => (
            <div key={key} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <dt className="text-[var(--text-muted)]">{formatFieldLabel(key)}</dt>
              <dd className={`font-medium ${accentClass} break-words text-right`}>
                {formatReadableValue(value)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

export function CommandCenter({ activePlan, onPlanUpdated }: CommandCenterProps) {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);
  const [rawJsonOpen, setRawJsonOpen] = useState<Record<number, boolean>>({});
  const [playbackIdx, setPlaybackIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const logs: AgentLogItem[] = activePlan?.logs ?? [];

  useEffect(() => {
    if (playbackIdx === null) return;
    if (playbackIdx >= logs.length - 1) {
      const doneTimer = window.setTimeout(() => setPlaybackIdx(null), 1200);
      return () => window.clearTimeout(doneTimer);
    }
    const timer = window.setTimeout(() => setPlaybackIdx((i) => (i === null ? null : i + 1)), 650);
    return () => window.clearTimeout(timer);
  }, [playbackIdx, logs.length]);

  async function runQuickExecution(verified: boolean) {
    setBusy(true);
    setError("");
    try {
      const res = await api.plan({
        meals: 300,
        minutes: 90,
        verified,
        excluded: [],
        previous_plan_id: activePlan?.plan_id ?? null,
      });
      onPlanUpdated(res);
      setPlaybackIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Execution failed");
    } finally {
      setBusy(false);
    }
  }

  function getNodeLog(agentName: string): AgentLogItem | undefined {
    return logs.find((l) => l.agent === agentName);
  }

  function getNodeState(agentName: string): NodeVisualState {
    if (busy) return "running";
    if (playbackIdx !== null && logs[playbackIdx]?.agent === agentName) return "running";
    const log = getNodeLog(agentName);
    if (!log) return "idle";
    if (log.status === "blocked") return "blocked";
    if (log.status === "fallback" || log.status === "warning") return "fallback";
    return "completed";
  }

  const totalDurationMs = logs.reduce((acc, l) => acc + (l.duration_ms ?? 0), 0);

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <SurfaceCard className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#B9F568]/15 p-2">
              <Bot className="h-5 w-5 text-[#B9F568]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">
                7-Agent LangGraph Execution Command Center
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Connected workflow state, tool calls, recorded durations, and Groq vs. fallback mode.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activePlan && (
            <StatusBadge tone={activePlan.mode.includes("Groq") ? "lime" : "amber"}>
              {activePlan.mode}
              {activePlan.llm_model ? ` · ${activePlan.llm_model}` : ""}
            </StatusBadge>
          )}
          <ActionButton variant="secondary" disabled={busy} onClick={() => runQuickExecution(false)}>
            <ShieldAlert className="h-4 w-4 text-[#D9B878]" />
            Test Blocked Gate
          </ActionButton>
          <ActionButton disabled={busy} onClick={() => runQuickExecution(true)}>
            <Play className="h-4 w-4" />
            {busy ? "Running…" : "Execute 300-Meal Pipeline"}
          </ActionButton>
          {logs.length > 0 && (
            <ActionButton
              variant="ghost"
              onClick={() => setPlaybackIdx(0)}
              disabled={playbackIdx !== null}
            >
              {playbackIdx !== null ? "Playing Recorded Trace…" : "Replay Recorded Trace"}
            </ActionButton>
          )}
        </div>
      </SurfaceCard>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Sophisticated Connected Workflow Graph */}
      <SurfaceCard className="overflow-hidden">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
              LangGraph Pipeline {activePlan ? `· ${activePlan.plan_id}` : ""}
            </span>
            {activePlan?.blocked && (
              <StatusBadge tone="danger">Conditional Short-Circuit: Safety Blocked</StatusBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" /> Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#B9F568]" /> Running
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#D9B878]" /> Fallback / Warn
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-400" /> Blocked
            </span>
            {activePlan && (
              <span className="ml-2 font-semibold text-[#B9F568]">
                {totalDurationMs.toFixed(1)} ms total
              </span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-[880px] items-stretch justify-between gap-2 xl:min-w-0">
            {PIPELINE_NODES.map((node, index) => {
              const Icon = node.icon;
              const log = getNodeLog(node.id);
              const state = getNodeState(node.id);
              const isSelected = selectedAgent === node.id;

              const styleByState: Record<NodeVisualState, string> = {
                idle: "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 opacity-65",
                running: "border-[#B9F568] bg-[#B9F568]/15 shadow-md shadow-[#B9F568]/10",
                completed: "border-[#10B981]/60 bg-[#10B981]/10",
                fallback: "border-[#D9B878]/60 bg-[#D9B878]/10",
                blocked: "border-red-500/70 bg-red-500/15",
              };

              const badgeTone =
                state === "blocked"
                  ? "danger"
                  : state === "running"
                    ? "lime"
                    : state === "fallback"
                      ? "amber"
                      : state === "completed"
                        ? "emerald"
                        : "neutral";

              return (
                <div key={node.id} className="flex flex-1 items-center gap-2">
                  <motion.button
                    type="button"
                    animate={state === "running" ? { y: -3 } : { y: 0 }}
                    onClick={() => setSelectedAgent(isSelected ? null : node.id)}
                    className={`flex h-full w-full flex-col justify-between rounded-xl border p-3 text-left transition-all hover:border-[#B9F568]/70 ${
                      styleByState[state]
                    } ${isSelected ? "ring-2 ring-[#B9F568]" : ""}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-[11px] font-bold text-[var(--text-muted)]">
                        {node.step}
                      </span>
                      <div className="rounded-lg bg-[var(--bg-canvas)]/70 p-1.5">
                        <Icon className="h-4 w-4 text-[#B9F568]" />
                      </div>
                    </div>

                    <div className="my-2.5 min-w-0">
                      <p className="whitespace-nowrap font-display text-xs font-bold">{node.label}</p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">{node.sub}</p>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <StatusBadge tone={badgeTone} className="px-2 py-0 text-[10px] capitalize">
                        {state}
                      </StatusBadge>
                      {log?.duration_ms !== undefined && (
                        <span className="text-[10px] font-medium text-[var(--text-muted)]">
                          {log.duration_ms}ms
                        </span>
                      )}
                    </div>
                  </motion.button>

                  {index < PIPELINE_NODES.length - 1 && (
                    <div className="flex shrink-0 flex-col items-center">
                      <ArrowRight
                        className={`h-4 w-4 ${
                          log && state !== "blocked"
                            ? "text-[#10B981]"
                            : "text-[var(--border-subtle)]"
                        }`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </SurfaceCard>

      {/* Execution Timeline & Expandable I/O Details */}
      <div className="grid gap-5 xl:grid-cols-12">
        <SurfaceCard className="min-w-0 xl:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold">
              Recorded Execution Timeline &amp; Tool Calls
            </h3>
            {selectedAgent && (
              <button
                type="button"
                onClick={() => setSelectedAgent(null)}
                className="text-xs font-medium text-[#B9F568] hover:underline"
              >
                Show all agents
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-muted)]">
              No execution trace recorded yet. Run &ldquo;Execute 300-Meal Pipeline&rdquo; or
              &ldquo;Test Blocked Gate&rdquo; to inspect real LangGraph + OR-Tools tool calls.
            </div>
          ) : (
            <div className="space-y-2.5">
              {logs
                .map((log, idx) => ({ log, idx }))
                .filter(({ log }) => !selectedAgent || log.agent === selectedAgent)
                .map(({ log, idx }) => {
                  const isOpen = expandedIdx === idx;
                  const isHighlighted = playbackIdx === idx;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3.5 transition-colors ${
                        isHighlighted ? "border-[#B9F568] bg-[#B9F568]/10" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedIdx(isOpen ? null : idx)}
                        className="flex w-full items-start justify-between gap-3 text-left"
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          {isOpen ? (
                            <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-[#B9F568]" />
                          ) : (
                            <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold">
                              {log.agent ?? "System"}{" "}
                              <span className="font-normal text-[#B9F568]">· {log.tool}</span>
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--text-muted)]">{log.detail}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                          <StatusBadge
                            tone={
                              log.status === "blocked"
                                ? "danger"
                                : log.execution_mode === "llm"
                                  ? "lime"
                                  : log.status === "fallback"
                                    ? "amber"
                                    : "emerald"
                            }
                          >
                            {log.execution_mode ?? log.status}
                          </StatusBadge>
                          {log.duration_ms !== undefined && (
                            <span className="text-[11px] font-medium text-[var(--text-muted)]">
                              {log.duration_ms} ms
                            </span>
                          )}
                        </div>
                      </button>

                      {isOpen && log.io_details && (
                        <div className="mt-3 space-y-2.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
                          {/* Human-Readable Summary */}
                          <div className="grid gap-2.5 md:grid-cols-2">
                            <ReadableKeyValuePanel
                              title="Input Summary"
                              data={log.io_details.input ?? {}}
                            />
                            <ReadableKeyValuePanel
                              title="Output Summary"
                              data={log.io_details.output ?? {}}
                              accentClass="text-[#B9F568]"
                            />
                          </div>

                          {/* Nested Collapsible Raw JSON (Developer Mode) */}
                          <div className="rounded-lg border border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)]/50">
                            <button
                              type="button"
                              onClick={() =>
                                setRawJsonOpen((prev) => ({
                                  ...prev,
                                  [idx]: !prev[idx],
                                }))
                              }
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                            >
                              <span>View Raw JSON (Developer Mode)</span>
                              {rawJsonOpen[idx] ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#B9F568]" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                              )}
                            </button>

                            {rawJsonOpen[idx] && (
                              <div className="grid gap-2 border-t border-[var(--border-subtle)]/70 p-2.5 md:grid-cols-2">
                                <div className="rounded-lg bg-[var(--bg-canvas)]/80 p-2.5">
                                  <p className="mb-1 font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                    Input JSON
                                  </p>
                                  <pre className="overflow-x-auto text-[11px] text-[var(--text-primary)]">
                                    {JSON.stringify(log.io_details.input ?? {}, null, 2)}
                                  </pre>
                                </div>
                                <div className="rounded-lg bg-[var(--bg-canvas)]/80 p-2.5">
                                  <p className="mb-1 font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                    Output JSON
                                  </p>
                                  <pre className="overflow-x-auto text-[11px] text-[#B9F568]">
                                    {JSON.stringify(log.io_details.output ?? {}, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </SurfaceCard>

        {/* Decision Summary */}
        <SurfaceCard className="min-w-0 xl:col-span-4">
          <h3 className="font-display text-base font-semibold">Coordinator Decision Summary</h3>
          <div className="mt-3 space-y-3 text-sm">
            {activePlan ? (
              <>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 p-3.5 leading-relaxed">
                  {activePlan.summary}
                </div>
                <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)]">
                  <div className="flex justify-between">
                    <span>Solver status</span>
                    <strong className="text-[var(--text-primary)]">
                      {activePlan.solver_status}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Unallocated meals</span>
                    <strong className="text-[#D9B878]">{activePlan.unallocated} Meals</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Execution mode</span>
                    <strong className="text-[#B9F568]">{activePlan.mode}</strong>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-center text-xs text-[var(--text-muted)]">
                Execute the pipeline to inspect solver status and summary output.
              </div>
            )}
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
