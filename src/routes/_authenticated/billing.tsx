import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard, StatCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";
import { Wallet, Plus, X, Trash2, Receipt } from "lucide-react";

export const Route = createFileRoute("/_authenticated/billing")({
  head: () => ({ meta: [{ title: "Billing — MediCore" }] }),
  component: BillingPage,
});

type Invoice = { id: string; patient_id: string; total: number; status: string; due_date: string | null; notes: string | null; created_at: string };
type Item = { id?: string; description: string; quantity: number; unit_price: number };
type Payment = { id: string; invoice_id: string; amount: number; method: string; reference: string | null; paid_at: string };

function BillingPage() {
  const me = useCurrentUser();
  const [invs, setInvs] = useState<Invoice[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [open, setOpen] = useState<Invoice | null>(null);

  const canManage = me.role === "accountant" || me.role === "receptionist" || me.role === "hospital_admin" || me.role === "super_admin";

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("invoices").select("*").order("created_at", { ascending: false });
    setInvs((data ?? []) as Invoice[]);
    const ids = [...new Set((data ?? []).map((i) => i.patient_id))];
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      const m: Record<string, string> = {};
      (profs ?? []).forEach((p) => { m[p.id] = p.full_name ?? "Patient"; });
      setNames(m);
    }
    setLoading(false);
  };

  useEffect(() => { if (!me.loading) load(); }, [me.loading]);

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  const totalOutstanding = invs.filter((i) => i.status !== "paid" && i.status !== "cancelled").reduce((s, i) => s + Number(i.total), 0);
  const paidCount = invs.filter((i) => i.status === "paid").length;

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Billing</h1>
          <p className="mt-1 text-muted-foreground">{invs.length} invoice{invs.length === 1 ? "" : "s"}</p>
        </div>
        {canManage && (
          <button onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            <Plus className="h-4 w-4" /> New invoice
          </button>
        )}
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total invoices" value={invs.length} icon={Receipt} tone="primary" />
        <StatCard label="Paid" value={paidCount} icon={Wallet} tone="success" />
        <StatCard label="Outstanding" value={`$${totalOutstanding.toFixed(2)}`} icon={Wallet} tone="warning" />
      </div>

      <SectionCard title="Invoices">
        {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div> :
         invs.length === 0 ? (
          <div className="py-10 text-center"><Receipt className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" /><div className="text-sm text-muted-foreground">No invoices.</div></div>
         ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr><th className="py-2 pr-3">Patient</th><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Due</th><th className="py-2 pr-3">Total</th><th className="py-2 pr-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invs.map((i) => (
                  <tr key={i.id} className="cursor-pointer hover:bg-secondary/40" onClick={() => setOpen(i)}>
                    <td className="py-3 pr-3 font-medium">{names[i.patient_id] ?? "Patient"}</td>
                    <td className="py-3 pr-3 font-mono text-xs">{new Date(i.created_at).toLocaleDateString()}</td>
                    <td className="py-3 pr-3 font-mono text-xs">{i.due_date ?? "—"}</td>
                    <td className="py-3 pr-3 font-semibold">${Number(i.total).toFixed(2)}</td>
                    <td className="py-3 pr-3"><span className={`rounded-md px-2 py-0.5 text-xs ${i.status === "paid" ? "bg-success/15 text-success" : i.status === "cancelled" ? "bg-secondary" : "bg-warning/20 text-warning-foreground"}`}>{i.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
         )}
      </SectionCard>

      {showNew && <NewInvoice myId={me.userId} onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} />}
      {open && <InvoiceDetail invoice={open} patientName={names[open.patient_id]} canManage={canManage} myId={me.userId} onClose={() => setOpen(null)} onChange={() => { setOpen(null); load(); }} />}
    </DashboardShell>
  );
}

function NewInvoice({ myId, onClose, onCreated }: { myId: string; onClose: () => void; onCreated: () => void }) {
  const [patients, setPatients] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const [patientId, setPatientId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<Item[]>([{ description: "", quantity: 1, unit_price: 0 }]);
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

  const total = items.reduce((s, i) => s + (Number(i.quantity) * Number(i.unit_price)), 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) return toast.error("Select a patient");
    const clean = items.filter((i) => i.description.trim());
    if (!clean.length) return toast.error("Add at least one line item");
    setBusy(true);
    const { data: inv, error } = await supabase.from("invoices").insert({
      patient_id: patientId, total, status: "issued",
      due_date: dueDate || null, notes: notes || null, created_by: myId,
    }).select("id").single();
    if (error || !inv) { setBusy(false); return toast.error(error?.message ?? "Failed"); }
    const { error: itErr } = await supabase.from("invoice_items").insert(clean.map((i) => ({ ...i, quantity: Number(i.quantity), unit_price: Number(i.unit_price), invoice_id: inv.id })));
    setBusy(false);
    if (itErr) return toast.error(itErr.message);
    toast.success("Invoice issued");
    onCreated();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-xl font-bold">New invoice</h2><button type="button" onClick={onClose}><X className="h-4 w-4" /></button></div>
        <div className="space-y-3 text-sm">
          <label className="block">Patient<select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2">
            <option value="">Select patient…</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.id}</option>)}
          </select></label>
          <label className="block">Due date<input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase">Line items</label>
              <button type="button" onClick={() => setItems([...items, { description: "", quantity: 1, unit_price: 0 }])} className="text-xs text-accent">+ Add</button>
            </div>
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input required placeholder="Description" value={it.description} onChange={(e) => { const c = [...items]; c[idx].description = e.target.value; setItems(c); }} className="col-span-6 rounded-md border border-input bg-background px-2 py-1.5" />
                <input type="number" min={0} step="0.01" value={it.quantity} onChange={(e) => { const c = [...items]; c[idx].quantity = Number(e.target.value); setItems(c); }} className="col-span-2 rounded-md border border-input bg-background px-2 py-1.5" />
                <input type="number" min={0} step="0.01" value={it.unit_price} onChange={(e) => { const c = [...items]; c[idx].unit_price = Number(e.target.value); setItems(c); }} className="col-span-3 rounded-md border border-input bg-background px-2 py-1.5" />
                <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="col-span-1 text-destructive" disabled={items.length === 1}><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>

          <label className="block">Notes<textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>

          <div className="rounded-md bg-secondary/50 px-3 py-2 text-right font-semibold">Total: ${total.toFixed(2)}</div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Issue invoice"}</button>
        </div>
      </form>
    </div>
  );
}

function InvoiceDetail({ invoice, patientName, canManage, myId, onClose, onChange }: { invoice: Invoice; patientName?: string; canManage: boolean; myId: string; onClose: () => void; onChange: () => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");

  useEffect(() => {
    (async () => {
      const [{ data: its }, { data: pays }] = await Promise.all([
        supabase.from("invoice_items").select("*").eq("invoice_id", invoice.id),
        supabase.from("payments").select("*").eq("invoice_id", invoice.id).order("paid_at"),
      ]);
      setItems((its ?? []) as Item[]);
      setPayments((pays ?? []) as Payment[]);
    })();
  }, [invoice.id]);

  const paidTotal = payments.reduce((s, p) => s + Number(p.amount), 0);
  const remaining = Number(invoice.total) - paidTotal;

  const recordPayment = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) return toast.error("Enter amount");
    const { error } = await supabase.from("payments").insert({ invoice_id: invoice.id, amount: amt, method, received_by: myId });
    if (error) return toast.error(error.message);
    const newPaid = paidTotal + amt;
    const newStatus = newPaid >= Number(invoice.total) ? "paid" : "partially_paid";
    await supabase.from("invoices").update({ status: newStatus }).eq("id", invoice.id);
    toast.success("Payment recorded");
    onChange();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-border bg-card p-6">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="font-display text-xl font-bold">Invoice</h2>
            <p className="text-xs text-muted-foreground">{patientName} · {new Date(invoice.created_at).toLocaleDateString()} · {invoice.status}</p>
          </div>
          <button onClick={onClose}><X className="h-4 w-4" /></button>
        </div>

        <table className="mb-4 w-full text-sm">
          <thead className="border-b border-border text-left text-xs text-muted-foreground"><tr><th className="py-1">Description</th><th>Qty</th><th>Unit</th><th className="text-right">Subtotal</th></tr></thead>
          <tbody className="divide-y divide-border">
            {items.map((it, i) => (
              <tr key={i}><td className="py-2">{it.description}</td><td>{it.quantity}</td><td>${Number(it.unit_price).toFixed(2)}</td><td className="text-right">${(Number(it.quantity) * Number(it.unit_price)).toFixed(2)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="mb-4 space-y-1 text-right text-sm">
          <div>Total: <span className="font-semibold">${Number(invoice.total).toFixed(2)}</span></div>
          <div>Paid: <span className="text-success">${paidTotal.toFixed(2)}</span></div>
          <div>Remaining: <span className="font-semibold">${remaining.toFixed(2)}</span></div>
        </div>

        {payments.length > 0 && (
          <div className="mb-4">
            <div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Payments</div>
            <ul className="space-y-1 text-xs">
              {payments.map((p) => (
                <li key={p.id} className="flex justify-between rounded-md border border-border px-2 py-1.5">
                  <span>{new Date(p.paid_at).toLocaleDateString()} · {p.method}</span>
                  <span className="font-mono">${Number(p.amount).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {canManage && remaining > 0 && invoice.status !== "cancelled" && (
          <div className="rounded-md border border-border bg-secondary/40 p-3">
            <div className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Record payment</div>
            <div className="flex gap-2">
              <input type="number" min={0} step="0.01" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm" />
              <select value={method} onChange={(e) => setMethod(e.target.value)} className="rounded-md border border-input bg-background px-3 py-1.5 text-sm">
                <option value="cash">Cash</option><option value="card">Card</option><option value="insurance">Insurance</option><option value="bank_transfer">Bank</option><option value="other">Other</option>
              </select>
              <button onClick={recordPayment} className="rounded-md bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground">Pay</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
