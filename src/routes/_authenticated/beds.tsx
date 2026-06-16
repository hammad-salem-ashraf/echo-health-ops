import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard, StatCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";
import { BedDouble, Plus, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/beds")({
  head: () => ({ meta: [{ title: "Beds & Wards — MediCore" }] }),
  component: BedsPage,
});

type Bed = { id: string; ward: string; bed_number: string; department_id: string | null; status: string; patient_id: string | null; admitted_at: string | null; notes: string | null };

function BedsPage() {
  const me = useCurrentUser();
  const [rows, setRows] = useState<Bed[]>([]);
  const [depts, setDepts] = useState<Array<{ id: string; name: string }>>([]);
  const [patients, setPatients] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [edit, setEdit] = useState<Bed | null>(null);
  const canManage = ["nurse","receptionist","hospital_admin","super_admin"].includes(me.role);

  const load = async () => {
    setLoading(true);
    const [{ data: bs }, { data: ds }, { data: roles }] = await Promise.all([
      supabase.from("beds").select("*").order("ward").order("bed_number"),
      supabase.from("departments").select("id, name").order("name"),
      supabase.from("user_roles").select("user_id").eq("role", "patient"),
    ]);
    setRows((bs ?? []) as Bed[]);
    setDepts(ds ?? []);
    const ids = (roles ?? []).map((r) => r.user_id);
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      setPatients(profs ?? []);
    }
    setLoading(false);
  };

  useEffect(() => { if (!me.loading) load(); }, [me.loading]);

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  const occupied = rows.filter((r) => r.status === "occupied").length;
  const available = rows.filter((r) => r.status === "available").length;
  const occupancy = rows.length ? Math.round((occupied / rows.length) * 100) : 0;

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Beds & Wards</h1>
          <p className="mt-1 text-muted-foreground">{rows.length} bed{rows.length === 1 ? "" : "s"} total</p>
        </div>
        {canManage && (
          <button onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            <Plus className="h-4 w-4" /> Add bed
          </button>
        )}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Available" value={available} icon={BedDouble} tone="success" />
        <StatCard label="Occupied" value={occupied} icon={BedDouble} tone="primary" />
        <StatCard label="Occupancy" value={`${occupancy}%`} icon={BedDouble} tone="accent" />
      </div>

      <SectionCard title="Inventory">
        {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div> :
         rows.length === 0 ? <div className="py-10 text-center"><BedDouble className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" /><div className="text-sm text-muted-foreground">No beds.</div></div> :
         (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground"><tr><th className="py-2 pr-3">Ward</th><th className="py-2 pr-3">Bed</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Patient</th><th className="py-2 pr-3"></th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-3 font-medium">{b.ward}</td>
                    <td className="py-3 pr-3 font-mono text-xs">{b.bed_number}</td>
                    <td className="py-3 pr-3"><span className={`rounded-md px-2 py-0.5 text-xs ${b.status === "available" ? "bg-success/15 text-success" : b.status === "occupied" ? "bg-primary/15 text-primary" : "bg-warning/20 text-warning-foreground"}`}>{b.status}</span></td>
                    <td className="py-3 pr-3">{b.patient_id ? (patients.find((p) => p.id === b.patient_id)?.full_name ?? "—") : "—"}</td>
                    <td className="py-3 pr-3 text-right">{canManage && <button onClick={() => setEdit(b)} className="text-xs text-accent">Manage</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
         )}
      </SectionCard>

      {(showNew || edit) && (
        <BedDialog initial={edit ?? undefined} depts={depts} patients={patients} onClose={() => { setShowNew(false); setEdit(null); }} onSaved={() => { setShowNew(false); setEdit(null); load(); }} />
      )}
    </DashboardShell>
  );
}

function BedDialog({ initial, depts, patients, onClose, onSaved }: { initial?: Bed; depts: Array<{ id: string; name: string }>; patients: Array<{ id: string; full_name: string | null }>; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    ward: initial?.ward ?? "", bed_number: initial?.bed_number ?? "",
    department_id: initial?.department_id ?? "", status: initial?.status ?? "available",
    patient_id: initial?.patient_id ?? "", notes: initial?.notes ?? "",
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const payload = {
      ward: f.ward, bed_number: f.bed_number,
      department_id: f.department_id || null,
      status: f.status,
      patient_id: f.status === "occupied" ? (f.patient_id || null) : null,
      admitted_at: f.status === "occupied" ? (initial?.admitted_at ?? new Date().toISOString()) : null,
      notes: f.notes || null,
    };
    const { error } = initial
      ? await supabase.from("beds").update(payload).eq("id", initial.id)
      : await supabase.from("beds").insert(payload);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Saved");
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-md rounded-xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-xl font-bold">{initial ? "Manage" : "Add"} bed</h2><button type="button" onClick={onClose}><X className="h-4 w-4" /></button></div>
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="Ward" value={f.ward} onChange={(e) => setF({ ...f, ward: e.target.value })} className="rounded-md border border-input bg-background px-3 py-2" />
            <input required placeholder="Bed #" value={f.bed_number} onChange={(e) => setF({ ...f, bed_number: e.target.value })} className="rounded-md border border-input bg-background px-3 py-2" />
          </div>
          <select value={f.department_id} onChange={(e) => setF({ ...f, department_id: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2">
            <option value="">Department (optional)…</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2">
            <option value="available">Available</option><option value="occupied">Occupied</option><option value="reserved">Reserved</option><option value="maintenance">Maintenance</option>
          </select>
          {f.status === "occupied" && (
            <select required value={f.patient_id} onChange={(e) => setF({ ...f, patient_id: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2">
              <option value="">Assign patient…</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.id}</option>)}
            </select>
          )}
          <textarea rows={2} placeholder="Notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2" />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </div>
  );
}
