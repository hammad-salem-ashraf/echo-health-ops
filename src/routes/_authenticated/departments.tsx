import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";
import { Building2, Plus, X, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/departments")({
  head: () => ({ meta: [{ title: "Departments — MediCore" }] }),
  component: DeptPage,
});

type Dept = { id: string; name: string; description: string | null; head_doctor_id: string | null };

function DeptPage() {
  const me = useCurrentUser();
  const [rows, setRows] = useState<Dept[]>([]);
  const [doctors, setDoctors] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<Dept | null>(null);
  const [showNew, setShowNew] = useState(false);
  const canManage = me.role === "hospital_admin" || me.role === "super_admin";

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("departments").select("*").order("name");
    setRows((data ?? []) as Dept[]);
    const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "doctor");
    const ids = (roles ?? []).map((r) => r.user_id);
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      setDoctors(profs ?? []);
    }
    setLoading(false);
  };

  useEffect(() => { if (!me.loading) load(); }, [me.loading]);

  const remove = async (id: string) => {
    if (!confirm("Delete this department?")) return;
    const { error } = await supabase.from("departments").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Removed");
    load();
  };

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  const docMap = new Map(doctors.map((d) => [d.id, d.full_name ?? "Doctor"]));

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Departments</h1>
          <p className="mt-1 text-muted-foreground">{rows.length} clinical department{rows.length === 1 ? "" : "s"}</p>
        </div>
        {canManage && (
          <button onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            <Plus className="h-4 w-4" /> Add department
          </button>
        )}
      </div>

      <SectionCard title="All departments">
        {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div> :
         rows.length === 0 ? <div className="py-10 text-center"><Building2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" /><div className="text-sm text-muted-foreground">No departments yet.</div></div> :
         (
          <ul className="divide-y divide-border">
            {rows.map((d) => (
              <li key={d.id} className="flex items-start justify-between gap-3 py-4">
                <div>
                  <div className="font-semibold">{d.name}</div>
                  {d.description && <div className="mt-1 text-xs text-muted-foreground">{d.description}</div>}
                  <div className="mt-1 text-xs">Head: <span className="font-medium">{d.head_doctor_id ? `Dr. ${docMap.get(d.head_doctor_id) ?? "—"}` : "Unassigned"}</span></div>
                </div>
                {canManage && (
                  <div className="flex gap-2">
                    <button onClick={() => setEdit(d)} className="text-xs text-accent">Edit</button>
                    <button onClick={() => remove(d.id)} className="text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
         )}
      </SectionCard>

      {(showNew || edit) && (
        <Dialog initial={edit ?? undefined} doctors={doctors} onClose={() => { setShowNew(false); setEdit(null); }} onSaved={() => { setShowNew(false); setEdit(null); load(); }} />
      )}
    </DashboardShell>
  );
}

function Dialog({ initial, doctors, onClose, onSaved }: { initial?: Dept; doctors: Array<{ id: string; full_name: string | null }>; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: initial?.name ?? "", description: initial?.description ?? "", head_doctor_id: initial?.head_doctor_id ?? "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const payload = { name: f.name, description: f.description || null, head_doctor_id: f.head_doctor_id || null };
    const { error } = initial
      ? await supabase.from("departments").update(payload).eq("id", initial.id)
      : await supabase.from("departments").insert(payload);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(initial ? "Updated" : "Created");
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-md rounded-xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-xl font-bold">{initial ? "Edit" : "Add"} department</h2><button type="button" onClick={onClose}><X className="h-4 w-4" /></button></div>
        <div className="space-y-3 text-sm">
          <input required placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          <textarea rows={2} placeholder="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          <select value={f.head_doctor_id} onChange={(e) => setF({ ...f, head_doctor_id: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2">
            <option value="">Head doctor (optional)…</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.full_name ?? d.id}</option>)}
          </select>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </div>
  );
}
