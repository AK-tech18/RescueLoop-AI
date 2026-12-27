import { useEffect, useState } from "react";
import { Building2, Search } from "lucide-react";
import { ActionButton, StatusBadge, SurfaceCard } from "@/components/ui";
import { api, type NgoRecord } from "@/lib/api";

export function NgoNetwork() {
  const [ngos, setNgos] = useState<NgoRecord[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    try {
      setNgos(await api.recipients());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load NGOs");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleActive(ngo: NgoRecord) {
    setBusy(true);
    setError("");
    try {
      await api.updateRecipient(ngo.id, { active: !ngo.active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setBusy(false);
    }
  }

  async function adjustCapacity(ngo: NgoRecord, delta: number) {
    setBusy(true);
    setError("");
    try {
      const nextCap = Math.max(0, ngo.capacity + delta);
      await api.updateRecipient(ngo.id, { capacity: nextCap });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update capacity");
    } finally {
      setBusy(false);
    }
  }

  const filtered = ngos.filter((n) => n.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5">
      <SurfaceCard className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold">NGO Recipient Network</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Live capacity, distance, priority scores, and availability controls. Fictional demo
            organizations are explicitly labeled.
          </p>
        </div>
        <StatusBadge tone="emerald">{ngos.filter((n) => n.active).length} Active</StatusBadge>
      </SurfaceCard>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search NGOs..."
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B9F568]"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {filtered.map((ngo) => {
          const utilPct =
            ngo.capacity > 0 ? Math.min(100, Math.round((ngo.current_load / ngo.capacity) * 100)) : 0;
          return (
            <SurfaceCard key={ngo.id} className="min-w-0 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="shrink-0 rounded-xl bg-[var(--bg-elevated)] p-2.5">
                    <Building2 className="h-5 w-5 text-[#10B981]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-semibold">{ngo.name}</h3>
                      {ngo.is_demo && <StatusBadge tone="amber">DEMO</StatusBadge>}
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      ID {ngo.id} · {ngo.km} km · Priority {ngo.priority_score}/10
                    </p>
                  </div>
                </div>
                <StatusBadge tone={ngo.active ? "lime" : "danger"}>
                  {ngo.active ? "Available" : "Paused"}
                </StatusBadge>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs text-[var(--text-muted)]">
                  <span>Capacity: {ngo.capacity} meals</span>
                  <span>Current load: {utilPct}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className="h-full bg-[#10B981] transition-all"
                    style={{ width: `${utilPct}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex gap-1.5">
                  <ActionButton
                    variant="secondary"
                    disabled={busy}
                    onClick={() => adjustCapacity(ngo, -25)}
                    className="px-2.5 py-1 text-xs"
                  >
                    -25 Cap
                  </ActionButton>
                  <ActionButton
                    variant="secondary"
                    disabled={busy}
                    onClick={() => adjustCapacity(ngo, 25)}
                    className="px-2.5 py-1 text-xs"
                  >
                    +25 Cap
                  </ActionButton>
                </div>

                <ActionButton
                  variant={ngo.active ? "ghost" : "primary"}
                  disabled={busy}
                  onClick={() => toggleActive(ngo)}
                  className="px-3 py-1.5 text-xs"
                >
                  {ngo.active ? "Pause NGO" : "Activate NGO"}
                </ActionButton>
              </div>
            </SurfaceCard>
          );
        })}
      </div>
    </div>
  );
}
