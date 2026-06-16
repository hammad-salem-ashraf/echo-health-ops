import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";
import { FlaskConical, Plus, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/laboratory")({
  head: () => ({ meta: [{ title: "Laboratory — MediCore" }] }),
  component: LabPage,
});

type Test = { id: string; code: string | null; name: string; category: string | null; price: number; sample_type: string | null };
type Order = { id: string; patient_id: string; doctor_id: string; test_id: string; status: string; priority: string; requested_at: string; completed_at: string | null; result: string | null; notes: string | null };

function LabPage() {
  const me = useCurrentUser();
  const [orders, setOrders] = useState<Order[]>([]);
  const [tests, setTests] = useState<Test[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [resultOf, setResultOf] = useState<Order | null>(null);

  const load = async () => {
    setLoading(true);
    const [{ data: ords }, { data: ts }] = await Promise.all([
      supabase.from("lab_orders").select("*").order("requested_at", { ascending: false }),
      supabase.from("lab_tests").select("*").order("name"),
    ]);
    setOrders((ords ?? []) as Order[]);
    setTests((ts ?? []) as Test[]);
    const ids = [...new Set((ords ?? []).flatMap((o) => [o.patient_id, o.doctor_id]))];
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
    const patch: Record<string, unknown> = { status };
    if (status === "completed") patch.completed_at = new Date().toISOString();
    const { error } = await supabase.from("lab_orders").update(patch).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Marked ${status}`);
    load();
  };

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  const testMap = new Map(tests.map((t) => [t.id, t]));
  const canCreate = me.role === "doctor";
  const canProcess = me.role === "lab_tech" || me.role === "hospital_admin" || me.role === "super_admin";

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Laboratory</h1>
          <p className="mt-1 text-muted-foreground">{orders.length} order{orders.length === 1 ? "" : "s"}</p>
        </div>
        {canCreate && (
          <button onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            <Plus className="h-4 w-4" /> New lab order
          </button>
        )}
      </div>

      <SectionCard title="Orders">
        {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div> :
         orders.length === 0 ? (
          <div className="py-10 text-center"><FlaskConical className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" /><div className="text-sm text-muted-foreground">No lab orders.</div></div>
         ) : (
          <ul className="divide-y divide-border">
            {orders.map((o) => {
              const t = testMap.get(o.test_id);
              return (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{t?.name ?? "Test"} <span className="ml-1 text-xs font-mono text-muted-foreground">{t?.code}</span></div>
                    <div className="text-xs text-muted-foreground">{names[o.patient_id] ?? "Patient"} · Dr. {names[o.doctor_id] ?? ""} · {new Date(o.requested_at).toLocaleString()}</div>
                    {o.result && <div className="mt-1 text-xs"><span className="font-semibold text-success">Result:</span> {o.result}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-xs ${o.priority === "stat" ? "bg-destructive/10 text-destructive" : o.priority === "urgent" ? "bg-warning/20 text-warning-foreground" : "bg-secondary"}`}>{o.priority}</span>
                    <span className={`rounded-md px-2 py-0.5 text-xs ${o.status === "completed" ? "bg-success/15 text-success" : o.status === "cancelled" ? "bg-secondary" : "bg-accent/15 text-accent"}`}>{o.status}</span>
                    {canProcess && o.status !== "completed" && o.status !== "cancelled" && (
                      <>
                        {o.status === "requested" && <button onClick={() => setStatus(o.id, "collected")} className="rounded-md bg-secondary px-2 py-1 text-xs">Collect</button>}
                        {o.status === "collected" && <button onClick={() => setStatus(o.id, "in_progress")} className="rounded-md bg-secondary px-2 py-1 text-xs">Start</button>}
                        <button onClick={() => setResultOf(o)} className="rounded-md bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground">Enter result</button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
         )}
      </SectionCard>

      {showNew && <NewOrder tests={tests} myId={me.userId} onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} />}
      {resultOf && <ResultDialog order={resultOf} onClose={() => setResultOf(null)} onSaved={() => { setResultOf(null); load(); }} />}
    </DashboardShell>
  );
}

function NewOrder({ tests, myId, onClose, onCreated }: { tests: Test[]; myId: string; onClose: () => void; onCreated: () => void }) {
  const [patients, setPatients] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const [patientId, setPatientId] = useState("");
  const [testId, setTestId] = useState("");
  const [priority, setPriority] = useState("routine");
  const [notes, setNotes] = useState("");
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
    if (!patientId || !testId) return toast.error("Select patient and test");
    setBusy(true);
    const { error } = await supabase.from("lab_orders").insert({
      patient_id: patientId, doctor_id: myId, test_id: testId, priority, notes: notes || null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Lab order created");
    onCreated();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-lg rounded-xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">New lab order</h2>
          <button type="button" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3 text-sm">
          <label className="block">Patient<select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2">
            <option value="">Select patient…</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.id}</option>)}
          </select></label>
          <label className="block">Test<select required value={testId} onChange={(e) => setTestId(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2">
            <option value="">Select test…</option>
            {tests.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.code}) — ${Number(t.price).toFixed(2)}</option>)}
          </select></label>
          <label className="block">Priority<select value={priority} onChange={(e) => setPriority(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2">
            <option value="routine">Routine</option><option value="urgent">Urgent</option><option value="stat">STAT</option>
          </select></label>
          <label className="block">Clinical notes<textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Order test"}</button>
        </div>
      </form>
    </div>
  );
}

function ResultDialog({ order, onClose, onSaved }: { order: Order; onClose: () => void; onSaved: () => void }) {
  const [result, setResult] = useState(order.result ?? "");
  const [notes, setNotes] = useState(order.notes ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("lab_orders").update({
      result, notes, status: "completed", completed_at: new Date().toISOString(),
    }).eq("id", order.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Result saved");
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-lg rounded-xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Enter lab result</h2>
          <button type="button" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3 text-sm">
          <label className="block">Result<textarea required rows={4} value={result} onChange={(e) => setResult(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>
          <label className="block">Lab notes<textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Mark completed"}</button>
        </div>
      </form>
    </div>
  );
}
