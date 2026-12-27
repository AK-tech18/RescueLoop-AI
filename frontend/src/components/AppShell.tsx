import React, { useState } from "react";
import {
  Activity,
  BarChart3,
  Bot,
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  HandHeart,
  Home,
  MapPin,
  Menu,
  Moon,
  Package,
  Route,
  Settings,
  Sun,
  X,
  Zap,
} from "lucide-react";
import { RescueLoopLogo } from "@/components/Logo";
import { StatusBadge } from "@/components/ui";
import type { HealthResponse } from "@/lib/api";
import { cn } from "@/lib/utils";

export type AppView =
  | "landing"
  | "dashboard"
  | "command-center"
  | "playground"
  | "operations"
  | "planner"
  | "donations"
  | "donors"
  | "ngos"
  | "impact"
  | "settings";

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  health: HealthResponse | null;
  backendOnline: boolean | null;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "dashboard", label: "Overview", icon: Compass },
  { id: "command-center", label: "AI Command Center", icon: Bot },
  { id: "playground", label: "Disruption Playground", icon: Zap },
  { id: "operations", label: "Live Operations", icon: MapPin },
  { id: "planner", label: "Rescue Planner", icon: Route },
  { id: "donations", label: "Donations", icon: Package },
  { id: "donors", label: "Donors", icon: HandHeart },
  { id: "ngos", label: "NGO Network", icon: Building2 },
  { id: "impact", label: "Impact Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings & About", icon: Settings },
  { id: "landing", label: "Landing Page", icon: Home },
];

const VIEW_TITLES: Record<AppView, string> = {
  landing: "Landing Overview",
  dashboard: "Operations Command Center",
  "command-center": "AI Agent Command Center",
  playground: "Interactive Disruption Playground",
  operations: "Live Rescue Operations",
  planner: "Rescue Planner",
  donations: "Donation Management",
  donors: "Donor Directory",
  ngos: "NGO Network",
  impact: "Impact Intelligence",
  settings: "Settings & About",
};

export function AppShell({
  activeView,
  onNavigate,
  health,
  backendOnline,
  theme,
  onToggleTheme,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 1280
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          "hidden border-r border-[var(--border-subtle)] bg-[var(--bg-card)] transition-all duration-200 md:flex md:flex-col",
          collapsed ? "w-20" : "w-56 xl:w-64"
        )}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-4">
          <RescueLoopLogo showText={!collapsed} size={30} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#B9F568]/15 text-[#B9F568]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-4">
          {!collapsed ? (
            <div className="space-y-1 text-xs text-[var(--text-muted)]">
              <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <Activity className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Simulation Workspace</span>
              </div>
              <p>Fictional recipients · Safe gate</p>
            </div>
          ) : (
            <Activity className="mx-auto h-4 w-4 text-[#10B981]" />
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-64 overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
            <div className="mb-5 flex items-center justify-between">
              <RescueLoopLogo size={28} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1 text-[var(--text-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium",
                      activeView === item.id
                        ? "bg-[#B9F568]/15 text-[#B9F568]"
                        : "text-[var(--text-muted)]"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-4 py-3 backdrop-blur sm:px-5 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="shrink-0 rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                RescueLoop AI · Emerald Intelligence
              </p>
              <h1 className="truncate font-display text-lg font-bold tracking-tight">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="amber">DEMO MODE</StatusBadge>

            <StatusBadge tone={backendOnline ? "emerald" : "danger"}>
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  backendOnline ? "bg-[#10B981]" : "bg-red-400"
                }`}
              />
              {backendOnline
                ? `Backend Connected${health?.groq_configured ? " · Groq Ready" : ""}`
                : "Backend Offline"}
            </StatusBadge>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[#10B981]/60"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#D9B878]" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1680px] flex-1 p-4 sm:p-5 lg:p-6 2xl:max-w-[1840px]">{children}</main>
      </div>
    </div>
  );
}
