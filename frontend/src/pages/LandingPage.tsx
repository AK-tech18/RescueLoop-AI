import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Clock,
  Cpu,
  GitBranch,
  Leaf,
  Play,
  RefreshCw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { RescueLoopLogo } from "@/components/Logo";
import { ActionButton, StatusBadge, SurfaceCard } from "@/components/ui";

interface LandingPageProps {
  onLaunchCommandCenter: () => void;
  onLaunchDemo: () => void;
  backendOnline: boolean | null;
}

const SEVEN_AGENTS = [
  {
    name: "Supervisor Agent",
    role: "Groq tool-calling & LangGraph routing",
    icon: Cpu,
  },
  {
    name: "Food Safety Agent",
    role: "Human verification & deadline gate",
    icon: ShieldCheck,
  },
  {
    name: "NGO Demand Matching",
    role: "Capacity, exclusions & priority fit",
    icon: Activity,
  },
  {
    name: "Allocation Agent",
    role: "OR-Tools CP-SAT optimization",
    icon: GitBranch,
  },
  {
    name: "Logistics Agent",
    role: "Fleet capacity & OSRM / fallback ETA",
    icon: Truck,
  },
  {
    name: "Dynamic Replanning",
    role: "6-disruption recovery & plan diffs",
    icon: RefreshCw,
  },
  {
    name: "Impact Analysis",
    role: "Diversion rate & CO2e estimates",
    icon: Leaf,
  },
];

const DISRUPTIONS = [
  "NGO rejection",
  "Capacity drop",
  "Delivery delay",
  "Vehicle breakdown",
  "Expiry window",
  "Urgent request",
];

const NETWORK_PATHS = [
  { id: "p-donor-gate", d: "M 54 130 L 126 130", color: "#D9B878" },
  { id: "p-gate-core", d: "M 158 130 L 222 130", color: "#10B981" },
  { id: "p-core-a", d: "M 262 114 C 296 86, 314 58, 344 54", color: "#B9F568" },
  { id: "p-core-b", d: "M 266 130 L 344 130", color: "#10B981" },
  { id: "p-core-d", d: "M 262 146 C 296 174, 314 202, 344 206", color: "#D9B878" },
];

export function LandingPage({
  onLaunchCommandCenter,
  onLaunchDemo,
  backendOnline,
}: LandingPageProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Subtle Emerald Ambient Depth & Faint Grid Texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 75% 50% at 68% 12%, rgba(16, 185, 129, 0.14), transparent 70%), radial-gradient(ellipse 50% 40% at 15% 25%, rgba(185, 245, 104, 0.06), transparent 65%), linear-gradient(to right, rgba(41, 66, 57, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(41, 66, 57, 0.22) 1px, transparent 1px)",
          backgroundSize: "100% 100%, 100% 100%, 36px 36px, 36px 36px",
        }}
      />

      {/* Sticky Frosted Navbar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)]/70 bg-[var(--bg-canvas)]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 2xl:max-w-[1440px]">
          <RescueLoopLogo size={38} />
          <div className="flex items-center gap-3">
            <StatusBadge tone={backendOnline ? "emerald" : "neutral"}>
              <span
                className={`h-2 w-2 rounded-full ${
                  backendOnline ? "bg-[#10B981]" : "bg-[var(--text-muted)]"
                }`}
              />
              {backendOnline ? "API Online" : "Checking API"}
            </StatusBadge>
            <ActionButton variant="secondary" onClick={onLaunchCommandCenter}>
              Command Center
            </ActionButton>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 pb-10 pt-8 sm:px-6 sm:pb-14 sm:pt-12 lg:grid-cols-12 lg:gap-12 2xl:max-w-[1440px]">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="min-w-0 lg:col-span-6"
        >
          <StatusBadge tone="lime" className="mb-5">
            Autonomous Food Rescue Coordination
          </StatusBadge>
          <h1 className="font-display text-[clamp(2rem,4vw,3.35rem)] font-bold leading-[1.08] tracking-tight">
            Surplus is not waste.{" "}
            <span className="text-[#B9F568]">It&apos;s an opportunity.</span>
          </h1>
          <p className="mt-4 font-display text-lg font-medium tracking-tight text-[#D9B878]">
            Rescue Food. Rethink Waste. Restore Hope.
          </p>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[var(--text-muted)]">
            Coordinate time-sensitive surplus food from donors to verified NGOs using LangGraph
            orchestration, OR-Tools optimization, and dynamic replanning when field disruptions
            occur.
          </p>

          <div className="mt-8 flex flex-wrap gap-3.5">
            <ActionButton onClick={onLaunchCommandCenter} className="px-6 py-3 text-sm">
              Launch Command Center
              <ArrowRight className="h-4 w-4" />
            </ActionButton>
            <ActionButton variant="secondary" onClick={onLaunchDemo} className="px-6 py-3 text-sm">
              <Play className="h-4 w-4 text-[#B9F568]" />
              Interactive Demo
            </ActionButton>
          </div>
        </motion.div>

        {/* Sophisticated Animated Rescue Network Visualization */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="lg:col-span-6"
        >
          <SurfaceCard className="relative overflow-hidden border-[#294239] bg-[#12271E]/95 p-5 shadow-xl shadow-black/25">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                  Coordination Flow
                </span>
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Illustrative Topology (Simulated)
                </p>
              </div>
              <StatusBadge tone="amber">Not Live Execution</StatusBadge>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[#081510]/85 p-3">
              <svg
                viewBox="0 0 430 260"
                className="w-full"
                role="img"
                aria-label="Illustrative rescue coordination network diagram"
              >
                {/* Base & Animated Connection Paths */}
                {NETWORK_PATHS.map((p, idx) => (
                  <g key={p.id}>
                    <path
                      d={p.d}
                      fill="none"
                      stroke={p.color}
                      strokeOpacity="0.22"
                      strokeWidth="2.5"
                    />
                    <path
                      id={p.id}
                      d={p.d}
                      fill="none"
                      stroke={p.color}
                      strokeWidth="2"
                      strokeDasharray="4 6"
                      strokeOpacity="0.75"
                    />
                    {/* Flowing Data Particle */}
                    <circle r="3.5" fill={p.color}>
                      <animateMotion
                        dur={`${2.1 + idx * 0.25}s`}
                        repeatCount="indefinite"
                        path={p.d}
                      />
                    </circle>
                  </g>
                ))}

                {/* Donor Node */}
                <g>
                  <circle cx="38" cy="130" r="18" fill="#19352A" stroke="#D9B878" strokeWidth="2" />
                  <text x="38" y="133" textAnchor="middle" fill="#EDF4E9" fontSize="9" fontWeight="700">
                    300
                  </text>
                  <text x="38" y="162" textAnchor="middle" fill="#A0BCAC" fontSize="8.5" fontWeight="600">
                    Donor Surplus
                  </text>
                </g>

                {/* Deterministic Safety Gate */}
                <g>
                  <rect
                    x="126"
                    y="112"
                    width="32"
                    height="36"
                    rx="8"
                    fill="#12271E"
                    stroke="#10B981"
                    strokeWidth="2"
                  />
                  <text x="142" y="129" textAnchor="middle" fill="#B9F568" fontSize="8" fontWeight="700">
                    SAFE
                  </text>
                  <text x="142" y="139" textAnchor="middle" fill="#EDF4E9" fontSize="7.5">
                    GATE
                  </text>
                  <text x="142" y="162" textAnchor="middle" fill="#A0BCAC" fontSize="8.5" fontWeight="600">
                    Human Check
                  </text>
                </g>

                {/* LangGraph + OR-Tools Core */}
                <g>
                  <circle cx="244" cy="130" r="24" fill="#19352A" stroke="#B9F568" strokeWidth="2.2" />
                  <text x="244" y="127" textAnchor="middle" fill="#B9F568" fontSize="9" fontWeight="700">
                    SOLVER
                  </text>
                  <text x="244" y="139" textAnchor="middle" fill="#EDF4E9" fontSize="7.5">
                    OR-Tools
                  </text>
                  <text x="244" y="168" textAnchor="middle" fill="#A0BCAC" fontSize="8.5" fontWeight="600">
                    7-Agent Core
                  </text>
                </g>

                {/* NGO Target Nodes */}
                {[
                  { y: 54, name: "Hope Kitchen", meta: "100m · 16m ETA", stroke: "#B9F568" },
                  { y: 130, name: "Community Table", meta: "150m · 22m ETA", stroke: "#10B981" },
                  { y: 206, name: "Open Hands", meta: "50m · Replan", stroke: "#D9B878" },
                ].map((n) => (
                  <g key={n.name}>
                    <rect
                      x="344"
                      y={n.y - 18}
                      width="78"
                      height="36"
                      rx="10"
                      fill="#12271E"
                      stroke={n.stroke}
                      strokeWidth="1.8"
                    />
                    <text x="383" y={n.y - 2} textAnchor="middle" fill="#EDF4E9" fontSize="8.5" fontWeight="700">
                      {n.name}
                    </text>
                    <text x="383" y={n.y + 10} textAnchor="middle" fill="#A0BCAC" fontSize="7.5">
                      {n.meta}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Illustrative example of constrained allocation &amp; rerouting.</span>
              <span className="font-semibold text-[#B9F568]">No fabricated telemetry</span>
            </div>
          </SurfaceCard>
        </motion.div>
      </section>

      {/* Problem · Replanning · Safety & Impact */}
      <section className="relative mx-auto grid max-w-7xl gap-5 px-4 pb-12 sm:px-6 md:grid-cols-3 2xl:max-w-[1440px]">
        <SurfaceCard className="transition-all duration-200 hover:-translate-y-0.5 hover:border-[#10B981]/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#D9B878]">
              The Problem
            </span>
            <Clock className="h-4 w-4 text-[#D9B878]" />
          </div>
          <h3 className="font-display mt-2.5 text-lg font-semibold">
            Time-sensitive safety &amp; delivery constraints
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
            Surplus food operates within strict food safety windows and delivery deadlines. Static
            dispatch breaks when capacity or routes change mid-rescue.
          </p>
        </SurfaceCard>

        <SurfaceCard className="transition-all duration-200 hover:-translate-y-0.5 hover:border-[#10B981]/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#B9F568]">
              Dynamic Replanning
            </span>
            <RefreshCw className="h-4 w-4 text-[#B9F568]" />
          </div>
          <h3 className="font-display mt-2.5 text-lg font-semibold">
            Autonomous recovery across 6 disruptions
          </h3>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {DISRUPTIONS.map((item) => (
              <StatusBadge key={item} tone="neutral">
                {item}
              </StatusBadge>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="transition-all duration-200 hover:-translate-y-0.5 hover:border-[#10B981]/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#10B981]">
              Safety &amp; Impact
            </span>
            <ShieldCheck className="h-4 w-4 text-[#10B981]" />
          </div>
          <h3 className="font-display mt-2.5 text-lg font-semibold">
            Deterministic safety, measurable rescue
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
            AI never falsely certifies food as safe. Mandatory human verification gates every plan
            while preserving confirmed deliveries on replan.
          </p>
        </SurfaceCard>
      </section>

      {/* Seven-Agent Architecture */}
      <section className="relative mx-auto max-w-7xl px-4 pb-16 sm:px-6 2xl:max-w-[1440px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#10B981]">
              Multi-Agent Pipeline
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold">
              Seven-Agent LangGraph Architecture
            </h2>
          </div>
          <ActionButton variant="secondary" onClick={onLaunchDemo}>
            Test Noida 300-Meal Demo
            <ArrowRight className="h-4 w-4" />
          </ActionButton>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SEVEN_AGENTS.map((agent, i) => {
            const Icon = agent.icon;
            return (
              <SurfaceCard
                key={agent.name}
                className="p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#10B981]/50"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-[#B9F568]">0{i + 1}</span>
                  <div className="rounded-lg bg-[#19352A] p-1.5">
                    <Icon className="h-4 w-4 text-[#10B981]" />
                  </div>
                </div>
                <h3 className="font-display mt-3 text-sm font-semibold">{agent.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  {agent.role}
                </p>
              </SurfaceCard>
            );
          })}
        </div>
      </section>
    </div>
  );
}
