import React, { useEffect, useState } from "react";
import { Play, Plus, Search, ShieldCheck } from "lucide-react";
import { ActionButton, StatusBadge, SurfaceCard } from "@/components/ui";
import { api, type DonationRecord, type DonorRecord } from "@/lib/api";
import type { PlanResponse } from "@/types/rescue";

interface DonationManagementProps {
  onPlanGenerated: (plan: PlanResponse) => void;
}

export function DonationManagement({ onPlanGenerated }: DonationManagementProps) {
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [donors, setDonors] = useState<DonorRecord[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Form state
  const [donorId, setDonorId] = useState("");
  const [title, setTitle] = useState("");
  const [foodType, setFoodType] = useState("Cooked Vegetarian Meals");
  const [mealsAvailable, setMealsAvailable] = useState(120);
  const [expiryMinutes, setExpiryMinutes] = useState(90);
  const [storageTemp, setStorageTemp] = useState("Hot-held > 60C");
  const [humanVerified, setHumanVerified] = useState(false);
  const [safetyNotes, setSafetyNotes] = useState("");

  async function loadData() {
    try {
      const [donList, donorList] = await Promise.all([api.donations(), api.donors()]);
      setDonations(donList);
      setDonors(donorList);
      if (!donorId && donorList.length > 0) setDonorId(donorList[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load donations");
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !donorId || mealsAvailable < 1) {
      setError("Title, donor, and valid meal quantity are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.createDonation({
        donor_id: donorId,
        title: title.trim(),
        food_type: foodType.trim(),
        meals_available: mealsAvailable,
        expiry_minutes: expiryMinutes,
        storage_temp: storageTemp,
        human_verified: humanVerified,
        safety_notes: safetyNotes.trim(),
      });
      setTitle("");
      setSafetyNotes("");
      setHumanVerified(false);
      setShowForm(false);
      setNotice("Donation saved to SQLite.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create donation");
    } finally {
      setBusy(false);
    }
  }

  async function toggleVerification(d: DonationRecord) {
    setBusy(true);
    setError("");
    try {
      await api.updateDonation(d.id, { human_verified: !d.human_verified });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update verification");
    } finally {
      setBusy(false);
    }
  }

  async function handlePlanFromDonation(d: DonationRecord) {
    setBusy(true);
    setError("");
    try {
      const res = await api.plan({
        meals: d.meals_available,
        minutes: d.expiry_minutes,
        verified: d.human_verified,
        excluded: [],
        donation_id: d.id,
      });
      if (!res.blocked) {
        await api.updateDonation(d.id, { status: "planned" });
        await loadData();
      }
      onPlanGenerated(res);
      setNotice(
        res.blocked
          ? "Plan blocked: mandatory human safety verification required."
          : `Rescue plan ${res.plan_id} generated for ${d.title}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate plan");
    } finally {
      setBusy(false);
    }
  }

  const filtered = donations.filter((d) => {
    const q = search.toLowerCase();
    const matchesSearch =
      d.title.toLowerCase().includes(q) || d.food_type.toLowerCase().includes(q);
    const matchesStatus = statusFilter === "all" || d.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-5">
      <SurfaceCard className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold">Surplus Food Donations</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Register surplus batches, record mandatory human safety verification, and dispatch plans.
          </p>
        </div>
        <ActionButton onClick={() => setShowForm((s) => !s)}>
          <Plus className="h-4 w-4" />
          {showForm ? "Close Form" : "New Donation"}
        </ActionButton>
      </SurfaceCard>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 p-3 text-sm text-[#B9F568]">
          {notice}
        </div>
      )}

      {showForm && (
        <SurfaceCard>
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="text-[var(--text-muted)]">Donation Title</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Tech Park Cafeteria Lunch Surplus"
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none focus:border-[#B9F568]"
              />
            </label>
            <label className="text-sm">
              <span className="text-[var(--text-muted)]">Donor</span>
              <select
                value={donorId}
                onChange={(e) => setDonorId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
              >
                {donors.map((dn) => (
                  <option key={dn.id} value={dn.id}>
                    {dn.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="text-[var(--text-muted)]">Food Type</span>
              <input
                value={foodType}
                onChange={(e) => setFoodType(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">
                <span className="text-[var(--text-muted)]">Meals</span>
                <input
                  type="number"
                  min={1}
                  value={mealsAvailable}
                  onChange={(e) => setMealsAvailable(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                />
              </label>
              <label className="text-sm">
                <span className="text-[var(--text-muted)]">Expiry (min)</span>
                <input
                  type="number"
                  min={1}
                  value={expiryMinutes}
                  onChange={(e) => setExpiryMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                />
              </label>
            </div>
            <label className="text-sm">
              <span className="text-[var(--text-muted)]">Storage Condition</span>
              <input
                value={storageTemp}
                onChange={(e) => setStorageTemp(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="text-[var(--text-muted)]">Safety Notes</span>
              <input
                value={safetyNotes}
                onChange={(e) => setSafetyNotes(e.target.value)}
                placeholder="Sealed containers, inspected by coordinator"
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={humanVerified}
                onChange={(e) => setHumanVerified(e.target.checked)}
                className="h-4 w-4 accent-[#B9F568]"
              />
              <span>Human coordinator safety check completed (AI never certifies food safety)</span>
            </label>
            <div className="sm:col-span-2">
              <ActionButton type="submit" disabled={busy}>
                Save Donation
              </ActionButton>
            </div>
          </form>
        </SurfaceCard>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search donations..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B9F568]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-sm outline-none sm:w-auto"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="planned">Planned</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      {/* Donation Cards */}
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {filtered.map((d) => {
          const donorName = donors.find((dn) => dn.id === d.donor_id)?.name ?? d.donor_id;
          return (
            <SurfaceCard key={d.id} className="min-w-0 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-semibold">{d.title}</h3>
                    {d.is_demo && <StatusBadge tone="amber">DEMO</StatusBadge>}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {donorName} · {d.food_type}
                  </p>
                </div>
                <StatusBadge tone={d.status === "planned" ? "lime" : "neutral"}>
                  {d.status}
                </StatusBadge>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-2.5 text-xs">
                <div>
                  <span className="text-[var(--text-muted)]">Meals</span>
                  <p className="font-semibold">{d.meals_available}</p>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Deadline</span>
                  <p className="font-semibold">{d.expiry_minutes} min</p>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Storage</span>
                  <p className="truncate font-semibold">{d.storage_temp}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => toggleVerification(d)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    d.human_verified
                      ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981]"
                      : "border-[#D9B878]/40 bg-[#D9B878]/10 text-[#D9B878]"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {d.human_verified ? "Human Verified" : "Mark Human Verified"}
                </button>

                <ActionButton
                  variant="secondary"
                  disabled={busy}
                  onClick={() => handlePlanFromDonation(d)}
                  className="px-3 py-1.5 text-xs"
                >
                  <Play className="h-3.5 w-3.5 text-[#B9F568]" />
                  Generate Plan
                </ActionButton>
              </div>
            </SurfaceCard>
          );
        })}
      </div>
    </div>
  );
}
