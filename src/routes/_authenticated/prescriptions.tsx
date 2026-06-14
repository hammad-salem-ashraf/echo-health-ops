import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";
import { Pill, Plus, X, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/prescriptions")({
  head: () => ({ meta: [{ title: "Prescriptions — MediCore" }] }),
  component: PrescriptionsPage,
});

type Presc = { id: string; patient_id: string; doctor_id: string; issued_at: string; status: string; notes: string | null };
type Item = { id: string; medication: string; dosage: string; frequency: string; duration: string | null; instructions: string | null };

function PrescriptionsPage() {
  const me = useCurrentUser();
  const [items, setItems] = useState<Presc[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Presc | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("prescriptions").select("*").order("issued_at", { ascending: false });
    if (error) { toast.error(error.message); setLoading(false); return; }
    setItems((data ?? []) as Presc[]);
    const ids = [...new Set((data ?? []).flatMap((p) => [p.patient_id, p.doctor_id]))];
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      const m: Record<string, string> = {};
      (profs ?? []).forEach((p) => { m[p.id] = p.full_name ?? "User"; });
      setNames(m);
    }
    setLoading(false);
  };

  useEffect(() => { if (!me.loading) load(); }, [me.loading]);

  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("prescriptions").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Marked ${status}`);
    load();
  };

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Prescriptions</h1>
          <p className="mt-1 text-muted-foreground">{items.length} total</p>
        </div>
        {me.role === "doctor" && (
          <button onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            <Plus className="h-4 w-4" /> New prescription
          </button>
        )}
      </div>

      <SectionCard title="All prescriptions">
        {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div> :
         items.length === 0 ? (
          <div className="py-10 text-center">
            <Pill className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
            <div className="text-sm text-muted-foreground">No prescriptions yet.</div>
          </div>
         ) : (
          <ul className="divide-y divide-border">
            {items.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-4">
                <button onClick={() => setOpen(p)} className="flex-1 text-left">
                  <div className="text-sm font-semibold">{names[p.patient_id] ?? "Patient"}</div>
                  <div className="text-xs text-muted-foreground">Dr. {names[p.doctor_id] ?? ""} · {new Date(p.issued_at).toLocaleDateString()}</div>
                </button>
                <div className="flex items-center gap-2">
                  <span className={`rounded-md px-2 py-0.5 text-xs ${
                    p.status === "active" ? "bg-success/15 text-success" :
                    p.status === "dispensed" ? "bg-accent/15 text-accent" :
                    "bg-secondary"
                  }`}>{p.status}</span>
                  {me.role === "pharmacist" && p.status === "active" && (
                    <button onClick={() => setStatus(p.id, "dispensed")} className="rounded-md bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground">Dispense</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
         )}
      </SectionCard>

      {open && <ViewPresc presc={open} patientName={names[open.patient_id]} doctorName={names[open.doctor_id]} onClose={() => setOpen(null)} />}
      {showNew && <NewPresc onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} myId={me.userId} />}
    </DashboardShell>
  );
}

function ViewPresc({ presc, patientName, doctorName, onClose }: { presc: Presc; patientName?: string; doctorName?: string; onClose: () => void }) {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("prescription_items").select("*").eq("prescription_id", presc.id);
      setItems((data ?? []) as Item[]);
    })();
  }, [presc.id]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="font-display text-xl font-bold">Prescription</h2>
            <p className="text-xs text-muted-foreground">{patientName} · Dr. {doctorName} · {new Date(presc.issued_at).toLocaleDateString()}</p>
          </div>
          <button onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        {items.length === 0 ? (
          <div className="py-4 text-sm text-muted-foreground">No items.</div>
        ) : (
          <ul className="space-y-3">
            {items.map((it) => (
              <li key={it.id} className="rounded-md border border-border p-3 text-sm">
                <div className="font-semibold">{it.medication}</div>
                <div className="mt-1 text-xs text-muted-foreground">{it.dosage} · {it.frequency}{it.duration ? ` · ${it.duration}` : ""}</div>
                {it.instructions && <div className="mt-1 text-xs">{it.instructions}</div>}
              </li>
            ))}
          </ul>
        )}
        {presc.notes && <div className="mt-4 text-sm"><span className="text-xs font-semibold uppercase text-muted-foreground">Notes</span><div className="mt-1">{presc.notes}</div></div>}
      </div>
    </div>
  );
}

function NewPresc({ onClose, onCreated, myId }: { onClose: () => void; onCreated: () => void; myId: string }) {
  const [patients, setPatients] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const [patientId, setPatientId] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<Array<Omit<Item, "id">>>([{ medication: "", dosage: "", frequency: "", duration: "", instructions: "" }]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "patient");
      const ids = (roles ?? []).map((r) => r.user_id);
      if (ids.length) {
        const { data } = await supabase.from("profiles").select("id, full_name").in("id", ids);
        setPatients(data ?? []);
      }
    })();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) return toast.error("Select a patient");
    const cleanItems = items.filter((i) => i.medication.trim());
    if (!cleanItems.length) return toast.error("Add at least one medication");
    setBusy(true);
    const { data: presc, error } = await supabase.from("prescriptions").insert({
      patient_id: patientId, doctor_id: myId, notes: notes || null,
    }).select("id").single();
    if (error || !presc) { setBusy(false); return toast.error(error?.message ?? "Failed"); }
    const { error: itemsErr } = await supabase.from("prescription_items").insert(
      cleanItems.map((i) => ({ ...i, prescription_id: presc.id }))
    );
    setBusy(false);
    if (itemsErr) return toast.error(itemsErr.message);
    toast.success("Prescription created");
    onCreated();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">New prescription</h2>
          <button type="button" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Patient *</label>
            <select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2">
              <option value="">Select patient…</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.id}</option>)}
            </select>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium">Medications</label>
              <button type="button" onClick={() => setItems([...items, { medication: "", dosage: "", frequency: "", duration: "", instructions: "" }])} className="text-xs text-accent">+ Add</button>
            </div>
            {items.map((it, idx) => (
              <div key={idx} className="rounded-md border border-border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold">Medication {idx + 1}</div>
                  {items.length > 1 && (
                    <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                  )}
                </div>
                <input required placeholder="Medication name" value={it.medication} onChange={(e) => { const c = [...items]; c[idx].medication = e.target.value; setItems(c); }} className="w-full rounded-md border border-input bg-background px-3 py-1.5" />
                <div className="grid grid-cols-2 gap-2">
                  <input required placeholder="Dosage (e.g. 500mg)" value={it.dosage} onChange={(e) => { const c = [...items]; c[idx].dosage = e.target.value; setItems(c); }} className="rounded-md border border-input bg-background px-3 py-1.5" />
                  <input required placeholder="Frequency (e.g. 2x daily)" value={it.frequency} onChange={(e) => { const c = [...items]; c[idx].frequency = e.target.value; setItems(c); }} className="rounded-md border border-input bg-background px-3 py-1.5" />
                </div>
                <input placeholder="Duration (e.g. 7 days)" value={it.duration ?? ""} onChange={(e) => { const c = [...items]; c[idx].duration = e.target.value; setItems(c); }} className="w-full rounded-md border border-input bg-background px-3 py-1.5" />
                <input placeholder="Instructions (e.g. take with food)" value={it.instructions ?? ""} onChange={(e) => { const c = [...items]; c[idx].instructions = e.target.value; setItems(c); }} className="w-full rounded-md border border-input bg-background px-3 py-1.5" />
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {busy ? "Saving…" : "Issue prescription"}
          </button>
        </div>
      </form>
    </div>
  );
}
