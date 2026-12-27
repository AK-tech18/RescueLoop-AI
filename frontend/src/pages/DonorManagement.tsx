import React, { useEffect, useState } from "react";
import { Building2, Edit3, Plus, Search } from "lucide-react";
import { ActionButton, StatusBadge, SurfaceCard } from "@/components/ui";
import { api, type DonationRecord, type DonorRecord } from "@/lib/api";

export function DonorManagement() {
  const [donors, setDonors] = useState<DonorRecord[]>([]);
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [donorType, setDonorType] = useState("Event / Banquet");
  const [address, setAddress] = useState("");
  const [contactName, setContactName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [dList, donList] = await Promise.all([api.donors(), api.donations()]);
      setDonors(dList);
      setDonations(donList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load donors");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !address.trim()) {
      setError("Organization name and address are required.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (editingId) {
        await api.updateDonor(editingId, {
          name: name.trim(),
          donor_type: donorType.trim(),
          address: address.trim(),
          contact_name: contactName.trim() || "Coordinator",
        });
      } else {
        await api.createDonor({
          name: name.trim(),
          donor_type: donorType.trim(),
          address: address.trim(),
          contact_name: contactName.trim() || "Coordinator",
        });
      }
      setEditingId(null);
      setShowCreate(false);
      setName("");
      setAddress("");
      setContactName("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(d: DonorRecord) {
    setEditingId(d.id);
    setShowCreate(true);
    setName(d.name);
    setDonorType(d.donor_type);
    setAddress(d.address);
    setContactName(d.contact_name);
  }

  const filtered = donors.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.address.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <SurfaceCard className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold">Donor Directory</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Manage surplus food donors and view actual contribution histories.
          </p>
        </div>
        <ActionButton
          onClick={() => {
            setEditingId(null);
            setName("");
            setAddress("");
            setContactName("");
            setShowCreate((s) => !s);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Donor
        </ActionButton>
      </SurfaceCard>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {showCreate && (
        <SurfaceCard>
          <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="text-[var(--text-muted)]">Organization Name</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="text-[var(--text-muted)]">Type</span>
              <input
                value={donorType}
                onChange={(e) => setDonorType(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="text-[var(--text-muted)]">Address</span>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="text-[var(--text-muted)]">Contact Coordinator</span>
              <input
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
              />
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <ActionButton type="submit" disabled={busy}>
                {editingId ? "Update Donor" : "Create Donor"}
              </ActionButton>
              <ActionButton variant="ghost" type="button" onClick={() => setShowCreate(false)}>
                Cancel
              </ActionButton>
            </div>
          </form>
        </SurfaceCard>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search donors by name or location..."
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B9F568]"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {filtered.map((donor) => {
          const donorDonations = donations.filter((dn) => dn.donor_id === donor.id);
          const totalMeals = donorDonations.reduce((acc, dn) => acc + dn.meals_available, 0);
          return (
            <SurfaceCard key={donor.id} className="min-w-0 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="shrink-0 rounded-xl bg-[var(--bg-elevated)] p-2.5">
                    <Building2 className="h-5 w-5 text-[#D9B878]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-semibold leading-snug">{donor.name}</h3>
                      {donor.is_demo && <StatusBadge tone="amber">DEMO</StatusBadge>}
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {donor.donor_type} · {donor.address}
                    </p>
                  </div>
                </div>
                <ActionButton
                  variant="ghost"
                  onClick={() => startEdit(donor)}
                  className="shrink-0 px-2.5 py-1.5 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </ActionButton>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3.5 py-2.5 text-xs">
                <span>Contact: {donor.contact_name}</span>
                <span className="font-semibold text-[#B9F568]">
                  {donorDonations.length} donations · {totalMeals} meals
                </span>
              </div>
            </SurfaceCard>
          );
        })}
      </div>
    </div>
  );
}
