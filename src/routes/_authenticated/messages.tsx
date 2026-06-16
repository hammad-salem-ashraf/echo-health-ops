import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";
import { MessageSquare, Send, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/messages")({
  head: () => ({ meta: [{ title: "Messages — MediCore" }] }),
  component: MessagesPage,
});

type Msg = { id: string; sender_id: string; recipient_id: string; subject: string | null; body: string; read_at: string | null; created_at: string };

function MessagesPage() {
  const me = useCurrentUser();
  const [tab, setTab] = useState<"inbox" | "sent">("inbox");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [open, setOpen] = useState<Msg | null>(null);

  const load = async () => {
    if (!me.userId) return;
    setLoading(true);
    const col = tab === "inbox" ? "recipient_id" : "sender_id";
    const { data } = await supabase.from("messages").select("*").eq(col, me.userId).order("created_at", { ascending: false });
    setMsgs((data ?? []) as Msg[]);
    const ids = [...new Set((data ?? []).flatMap((m) => [m.sender_id, m.recipient_id]))];
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p) => { map[p.id] = p.full_name ?? "User"; });
      setNames(map);
    }
    setLoading(false);
  };

  useEffect(() => { if (!me.loading) load(); }, [me.loading, me.userId, tab]);

  const openMsg = async (m: Msg) => {
    setOpen(m);
    if (tab === "inbox" && !m.read_at) {
      await supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("id", m.id);
      load();
    }
  };

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Messages</h1>
          <p className="mt-1 text-muted-foreground">Internal communication</p>
        </div>
        <button onClick={() => setShowNew(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          <Send className="h-4 w-4" /> Compose
        </button>
      </div>

      <div className="mb-4 inline-flex rounded-md border border-border bg-card p-1">
        {(["inbox", "sent"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded px-4 py-1.5 text-sm capitalize ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{t}</button>
        ))}
      </div>

      <SectionCard title={tab === "inbox" ? "Inbox" : "Sent"}>
        {loading ? <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div> :
         msgs.length === 0 ? <div className="py-10 text-center"><MessageSquare className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" /><div className="text-sm text-muted-foreground">No messages.</div></div> :
         (
          <ul className="divide-y divide-border">
            {msgs.map((m) => (
              <li key={m.id}>
                <button onClick={() => openMsg(m)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-secondary/40">
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm ${tab === "inbox" && !m.read_at ? "font-bold" : "font-medium"}`}>
                      {tab === "inbox" ? names[m.sender_id] ?? "Unknown" : `To: ${names[m.recipient_id] ?? "Unknown"}`}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{m.subject ?? "(no subject)"} — {m.body.slice(0, 80)}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleDateString()}</div>
                </button>
              </li>
            ))}
          </ul>
         )}
      </SectionCard>

      {showNew && <Compose myId={me.userId} onClose={() => setShowNew(false)} onSent={() => { setShowNew(false); setTab("sent"); load(); }} />}
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={() => setOpen(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-xl border border-border bg-card p-6">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <div className="font-display text-lg font-bold">{open.subject ?? "(no subject)"}</div>
                <div className="text-xs text-muted-foreground">From {names[open.sender_id]} to {names[open.recipient_id]} · {new Date(open.created_at).toLocaleString()}</div>
              </div>
              <button onClick={() => setOpen(null)}><X className="h-4 w-4" /></button>
            </div>
            <div className="whitespace-pre-wrap text-sm">{open.body}</div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

function Compose({ myId, onClose, onSent }: { myId: string; onClose: () => void; onSent: () => void }) {
  const [recipients, setRecipients] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const [recipientId, setRecipientId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("profiles").select("id, full_name").neq("id", myId).order("full_name");
      setRecipients(data ?? []);
    })();
  }, [myId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientId || !body.trim()) return toast.error("Recipient and message required");
    setBusy(true);
    const { error } = await supabase.from("messages").insert({ sender_id: myId, recipient_id: recipientId, subject: subject || null, body });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Sent");
    onSent();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-lg rounded-xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-xl font-bold">New message</h2><button type="button" onClick={onClose}><X className="h-4 w-4" /></button></div>
        <div className="space-y-3 text-sm">
          <select required value={recipientId} onChange={(e) => setRecipientId(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2">
            <option value="">Recipient…</option>
            {recipients.map((r) => <option key={r.id} value={r.id}>{r.full_name ?? r.id}</option>)}
          </select>
          <input placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          <textarea required rows={6} placeholder="Message…" value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2" />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Sending…" : "Send"}</button>
        </div>
      </form>
    </div>
  );
}
