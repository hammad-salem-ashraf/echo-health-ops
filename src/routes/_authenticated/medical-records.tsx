import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";
import { FileText, Plus, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/medical-records")({
  head: () => ({ meta: [{ title: "Medical Records — MediCore" }] }),
  component: RecordsPage,
});

type Rec = {
  id: string; patient_id: string; doctor_id: string; visit_date: string;
  chief_complaint: string | null; diagnosis: string | null; treatment_plan: string | null;
  symptoms: string | null; notes: string | null;
};

function RecordsPage() {
  const me = useCurrentUser();
  const [items, setItems] = useState<Rec[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<Rec | null>(null);
  const [showNew, setShowNew] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("medical_records").select("*").order("visit_date", { ascending: false });
    if (error) { toast.error(error.message); setLoading(false); return; }
    setItems((data ?? []) as Rec[]);
    const ids = [...new Set((data ?? []).flatMap((r) => [r.patient_id, r.doctor_id]))];
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      const m: Record<string, string> = {};
      (profs ?? []).forEach((p) => { m[p.id] = p.full_name ?? "User"; });
      setNames(m);
    }
    setLoading(false);
  };

  useEffect(() => { if (!me.loading) load(); }, [me.loading]);

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Medical Records</h1>
          <p className="mt-1 text-muted-foreground">{items.length} total</p>
        </div>
        {me.role === "doctor" && (
          <button onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            <Plus className="h-4 w-4" /> New record
          </button>
        )}
      </div>

      <SectionCard title="Visit history">
        {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div> :
         items.length === 0 ? (
          <div className="py-10 text-center">
            <FileText className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
            <div className="text-sm text-muted-foreground">No records yet.</div>
          </div>
         ) : (
          <ul className="divide-y divide-border">
            {items.map((r) => (
              <li key={r.id} className="cursor-pointer py-4 hover:bg-secondary/50" onClick={() => setOpen(r)}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">{r.diagnosis || r.chief_complaint || "Visit"}</div>
                    <div className="text-xs text-muted-foreground">
                      Patient: {names[r.patient_id] ?? "—"} · Dr. {names[r.doctor_id] ?? "—"}
                    </div>
                  </div>
                  <div className="text-xs font-mono text-muted-foreground">{new Date(r.visit_date).toLocaleDateString()}</div>
                </div>
              </li>
            ))}
          </ul>
         )}
      </SectionCard>

      {open && <ViewDialog rec={open} patientName={names[open.patient_id]} doctorName={names[open.doctor_id]} onClose={() => setOpen(null)} />}
      {showNew && <NewDialog onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} myId={me.userId} />}
    </DashboardShell>
  );
}

function ViewDialog({ rec, patientName, doctorName, onClose }: { rec: Rec; patientName?: string; doctorName?: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="font-display text-xl font-bold">{rec.diagnosis || "Visit"}</h2>
            <p className="text-xs text-muted-foreground">
              {new Date(rec.visit_date).toLocaleString()} · {patientName ?? "Patient"} · Dr. {doctorName ?? ""}
            </p>
          </div>
          <button onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-4 text-sm">
          {[
            ["Chief complaint", rec.chief_complaint],
            ["Symptoms", rec.symptoms],
            ["Diagnosis", rec.diagnosis],
            ["Treatment plan", rec.treatment_plan],
            ["Notes", rec.notes],
          ].map(([k, v]) => (
            <div key={k}>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{k}</div>
              <div className="mt-1 whitespace-pre-wrap">{v || "—"}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function NewDialog({ onClose, onCreated, myId }: { onClose: () => void; onCreated: () => void; myId: string }) {
  const [patients, setPatients] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const [form, setForm] = useState({ patient_id: "", chief_complaint: "", symptoms: "", diagnosis: "", treatment_plan: "", notes: "" });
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
    if (!form.patient_id) return toast.error("Select a patient");
    setBusy(true);
    const { error } = await supabase.from("medical_records").insert({ ...form, doctor_id: myId });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Record created");
    onCreated();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">New medical record</h2>
          <button type="button" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium">Patient *</label>
            <select required value={form.patient_id} onChange={(e) => setForm({ ...form, patient_id: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2">
              <option value="">Select patient…</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.id}</option>)}
            </select>
          </div>
          {(["chief_complaint","symptoms","diagnosis","treatment_plan","notes"] as const).map((k) => (
            <div key={k}>
              <label className="mb-1 block text-xs font-medium capitalize">{k.replace("_", " ")}</label>
              <textarea rows={k === "notes" || k === "treatment_plan" ? 3 : 2} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2" />
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {busy ? "Saving…" : "Save record"}
          </button>
        </div>
      </form>
    </div>
  );
}
