import { useEffect, useState } from "react";
import { AppShell, type AppView } from "@/components/AppShell";
import { api, type HealthResponse } from "@/lib/api";
import { CommandCenter } from "@/pages/CommandCenter";
import { DisruptionPlayground } from "@/pages/DisruptionPlayground";
import { DonationManagement } from "@/pages/DonationManagement";
import { DonorManagement } from "@/pages/DonorManagement";
import { ImpactIntelligence } from "@/pages/ImpactIntelligence";
import { LandingPage } from "@/pages/LandingPage";
import { LiveOperations } from "@/pages/LiveOperations";
import { NgoNetwork } from "@/pages/NgoNetwork";
import { OperationsDashboard } from "@/pages/OperationsDashboard";
import { RescuePlanner } from "@/pages/RescuePlanner";
import { SettingsAbout } from "@/pages/SettingsAbout";
import type { PlanResponse } from "@/types/rescue";

export function App() {
  const [view, setView] = useState<AppView>("landing");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [activePlan, setActivePlan] = useState<PlanResponse | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.add("light");
      root.classList.remove("dark");
    }
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    async function checkHealth() {
      try {
        const res = await api.health();
        if (mounted) {
          setHealth(res);
          setBackendOnline(res.status === "ok");
        }
      } catch {
        if (mounted) {
          setBackendOnline(false);
        }
      }
    }
    checkHealth();
    const timer = window.setInterval(checkHealth, 30000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  if (view === "landing") {
    return (
      <LandingPage
        backendOnline={backendOnline}
        onLaunchCommandCenter={() => setView("dashboard")}
        onLaunchDemo={() => setView("playground")}
      />
    );
  }

  return (
    <AppShell
      activeView={view}
      onNavigate={setView}
      health={health}
      backendOnline={backendOnline}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
    >
      {view === "dashboard" && (
        <OperationsDashboard
          activePlan={activePlan}
          onPlanUpdated={setActivePlan}
          onOpenPlanner={() => setView("planner")}
        />
      )}
      {view === "command-center" && (
        <CommandCenter activePlan={activePlan} onPlanUpdated={setActivePlan} />
      )}
      {view === "playground" && (
        <DisruptionPlayground activePlan={activePlan} onPlanUpdated={setActivePlan} />
      )}
      {view === "operations" && (
        <LiveOperations activePlan={activePlan} onPlanUpdated={setActivePlan} theme={theme} />
      )}
      {view === "planner" && (
        <RescuePlanner activePlan={activePlan} onPlanUpdated={setActivePlan} />
      )}
      {view === "donations" && (
        <DonationManagement
          onPlanGenerated={(p) => {
            setActivePlan(p);
            if (!p.blocked) setView("operations");
          }}
        />
      )}
      {view === "donors" && <DonorManagement />}
      {view === "ngos" && <NgoNetwork />}
      {view === "impact" && <ImpactIntelligence />}
      {view === "settings" && (
        <SettingsAbout
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          health={health}
          backendOnline={backendOnline}
        />
      )}
    </AppShell>
  );
}
