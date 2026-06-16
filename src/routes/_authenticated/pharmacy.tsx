import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard, StatCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";
import { Pill, Plus, X, AlertTriangle, Package } from "lucide-react";

export const Route = createFileRoute("/_authenticated/pharmacy")({
  head: () => ({ meta: [{ title: "Pharmacy — MediCore" }] }),
  component: PharmacyPage,
});

type Med = {
  id: string; name: string; sku: string | null; form: string | null; strength: string | null;
  stock: number; unit_price: number; reorder_level: number; notes: string | null;
};

function PharmacyPage() {
  const me = useCurrentUser();
  const [meds, setMeds] = useState<Med[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [edit, setEdit] = useState<Med | null>(null);

  const canManage = me.role === "pharmacist" || me.role === "hospital_admin" || me.role === "super_admin";

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("medications").select("*").order("name");
    if (error) toast.error(error.message);
    setMeds((data ?? []) as Med[]);
    setLoading(false);
  };

  useEffect(() => { if (!me.loading) load(); }, [me.loading]);

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  const filtered = meds.filter((m) => !search || m.name.toLowerCase().includes(search.toLowerCase()) || (m.sku ?? "").toLowerCase().includes(search.toLowerCase()));
  const lowStock = meds.filter((m) => m.stock <= m.reorder_level).length;
  const totalValue = meds.reduce((sum, m) => sum + Number(m.unit_price) * m.stock, 0);

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Pharmacy Inventory</h1>
          <p className="mt-1 text-muted-foreground">{meds.length} medications in catalog</p>
        </div>
        {canManage && (
          <button onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            <Plus className="h-4 w-4" /> Add medication
          </button>
        )}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total SKUs" value={meds.length} icon={Package} tone="primary" />
        <StatCard label="Low stock alerts" value={lowStock} icon={AlertTriangle} tone={lowStock > 0 ? "destructive" : "success"} />
        <StatCard label="Inventory value" value={`$${totalValue.toFixed(2)}`} icon={Pill} tone="accent" />
      </div>

      <SectionCard title="Stock" action={
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="rounded-md border border-input bg-background px-3 py-1.5 text-sm" />
      }>
        {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div> :
         filtered.length === 0 ? (
          <div className="py-10 text-center"><Pill className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" /><div className="text-sm text-muted-foreground">No medications.</div></div>
         ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">SKU</th><th className="py-2 pr-3">Form</th><th className="py-2 pr-3">Strength</th><th className="py-2 pr-3">Stock</th><th className="py-2 pr-3">Price</th><th className="py-2 pr-3"></th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((m) => {
                  const low = m.stock <= m.reorder_level;
                  return (
                    <tr key={m.id}>
                      <td className="py-3 pr-3 font-medium">{m.name}</td>
                      <td className="py-3 pr-3 font-mono text-xs text-muted-foreground">{m.sku ?? "—"}</td>
                      <td className="py-3 pr-3">{m.form ?? "—"}</td>
                      <td className="py-3 pr-3">{m.strength ?? "—"}</td>
                      <td className="py-3 pr-3">
                        <span className={`rounded-md px-2 py-0.5 text-xs ${low ? "bg-destructive/10 text-destructive" : "bg-success/15 text-success"}`}>{m.stock}{low && " ⚠"}</span>
                      </td>
                      <td className="py-3 pr-3">${Number(m.unit_price).toFixed(2)}</td>
                      <td className="py-3 pr-3 text-right">{canManage && <button onClick={() => setEdit(m)} className="text-xs text-accent">Edit</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
         )}
      </SectionCard>

      {(showNew || edit) && (
        <MedDialog
          initial={edit ?? undefined}
          onClose={() => { setShowNew(false); setEdit(null); }}
          onSaved={() => { setShowNew(false); setEdit(null); load(); }}
        />
      )}
    </DashboardShell>
  );
}

function MedDialog({ initial, onClose, onSaved }: { initial?: Med; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: initial?.name ?? "", sku: initial?.sku ?? "", form: initial?.form ?? "",
    strength: initial?.strength ?? "", stock: initial?.stock ?? 0,
    unit_price: initial?.unit_price ?? 0, reorder_level: initial?.reorder_level ?? 10,
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const payload = { ...f, stock: Number(f.stock), unit_price: Number(f.unit_price), reorder_level: Number(f.reorder_level), sku: f.sku || null, form: f.form || null, strength: f.strength || null };
    const op = initial
      ? supabase.from("medications").update(payload).eq("id", initial.id)
      : supabase.from("medications").insert(payload);
    const { error } = await op;
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(initial ? "Updated" : "Added");
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-lg rounded-xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{initial ? "Edit" : "Add"} medication</h2>
          <button type="button" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3 text-sm">
          <input required placeholder="Name *" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="SKU" value={f.sku} onChange={(e) => setF({ ...f, sku: e.target.value })} className="rounded-md border border-input bg-background px-3 py-2" />
            <input placeholder="Form (Tablet, Syrup…)" value={f.form} onChange={(e) => setF({ ...f, form: e.target.value })} className="rounded-md border border-input bg-background px-3 py-2" />
          </div>
          <input placeholder="Strength (e.g. 500 mg)" value={f.strength} onChange={(e) => setF({ ...f, strength: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs">Stock<input type="number" min={0} required value={f.stock} onChange={(e) => setF({ ...f, stock: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>
            <label className="text-xs">Unit price<input type="number" min={0} step="0.01" required value={f.unit_price} onChange={(e) => setF({ ...f, unit_price: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>
            <label className="text-xs">Reorder at<input type="number" min={0} required value={f.reorder_level} onChange={(e) => setF({ ...f, reorder_level: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </div>
  );
}
