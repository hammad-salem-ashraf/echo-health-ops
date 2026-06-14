import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";
import { CalendarCheck, Plus, X } from "lucide-react";

export const Route = createFileRoute("/_authenticated/appointments")({
  head: () => ({ meta: [{ title: "Appointments — MediCore" }] }),
  component: AppointmentsPage,
});

type Appt = {
  id: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
  type: string;
  reason: string | null;
  room: string | null;
  patient_id: string;
  doctor_id: string;
};

type NameMap = Record<string, string>;

function AppointmentsPage() {
  const me = useCurrentUser();
  const [items, setItems] = useState<Appt[]>([]);
  const [names, setNames] = useState<NameMap>({});
  const [loading, setLoading] = useState(true);
  const [showBook, setShowBook] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .order("scheduled_at", { ascending: true });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    setItems((data ?? []) as Appt[]);
    const ids = [...new Set((data ?? []).flatMap((a) => [a.patient_id, a.doctor_id]))];
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, full_name").in("id", ids);
      const map: NameMap = {};
      (profs ?? []).forEach((p) => { map[p.id] = p.full_name ?? "User"; });
      setNames(map);
    }
    setLoading(false);
  };

  useEffect(() => { if (!me.loading) load(); }, [me.loading]);

  const updateStatus = async (id: string, status: "scheduled" | "confirmed" | "in_progress" | "completed" | "cancelled" | "no_show") => {
    const { error } = await supabase.from("appointments").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Marked ${status}`);
    load();
  };

  const cancel = async (id: string) => {
    if (!confirm("Cancel this appointment?")) return;
    const { error } = await supabase.from("appointments").update({ status: "cancelled" }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Cancelled");
    load();
  };

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  const canBook = ["patient", "receptionist", "hospital_admin", "super_admin"].includes(me.role);

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Appointments</h1>
          <p className="mt-1 text-muted-foreground">{items.length} total</p>
        </div>
        {canBook && (
          <button onClick={() => setShowBook(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
            <Plus className="h-4 w-4" /> Book appointment
          </button>
        )}
      </div>

      <SectionCard title="All appointments">
        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center">
            <CalendarCheck className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
            <div className="text-sm text-muted-foreground">No appointments yet.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">When</th>
                  <th className="py-2 pr-3">Patient</th>
                  <th className="py-2 pr-3">Doctor</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Room</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-3 font-mono text-xs">{new Date(a.scheduled_at).toLocaleString()}</td>
                    <td className="py-3 pr-3">{names[a.patient_id] ?? "—"}</td>
                    <td className="py-3 pr-3">Dr. {names[a.doctor_id] ?? "—"}</td>
                    <td className="py-3 pr-3 capitalize">{a.type.replace("_", " ")}</td>
                    <td className="py-3 pr-3">
                      <span className={`rounded-md px-2 py-0.5 text-xs ${
                        a.status === "completed" ? "bg-success/15 text-success" :
                        a.status === "cancelled" ? "bg-destructive/10 text-destructive" :
                        a.status === "in_progress" ? "bg-accent/15 text-accent" :
                        "bg-secondary"
                      }`}>{a.status.replace("_", " ")}</span>
                    </td>
                    <td className="py-3 pr-3">{a.room ?? "—"}</td>
                    <td className="py-3 text-right">
                      {me.role === "doctor" && a.doctor_id === me.userId && a.status === "scheduled" && (
                        <button onClick={() => updateStatus(a.id, "in_progress")} className="rounded-md bg-accent px-2 py-1 text-xs font-semibold text-accent-foreground">Start</button>
                      )}
                      {me.role === "doctor" && a.doctor_id === me.userId && a.status === "in_progress" && (
                        <button onClick={() => updateStatus(a.id, "completed")} className="rounded-md bg-success px-2 py-1 text-xs font-semibold text-white">Complete</button>
                      )}
                      {a.status !== "cancelled" && a.status !== "completed" && (
                        <button onClick={() => cancel(a.id)} className="ml-2 rounded-md border border-border px-2 py-1 text-xs">Cancel</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {showBook && <BookDialog onClose={() => setShowBook(false)} onCreated={() => { setShowBook(false); load(); }} myRole={me.role} myId={me.userId} />}
    </DashboardShell>
  );
}

function BookDialog({ onClose, onCreated, myRole, myId }: { onClose: () => void; onCreated: () => void; myRole: string; myId: string }) {
  const [doctors, setDoctors] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const [patients, setPatients] = useState<Array<{ id: string; full_name: string | null }>>([]);
  const [doctorId, setDoctorId] = useState("");
  const [patientId, setPatientId] = useState(myRole === "patient" ? myId : "");
  const [when, setWhen] = useState("");
  const [reason, setReason] = useState("");
  const [type, setType] = useState("consultation");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: docRoles } = await supabase.from("user_roles").select("user_id").eq("role", "doctor");
      const docIds = (docRoles ?? []).map((r) => r.user_id);
      if (docIds.length) {
        const { data } = await supabase.from("profiles").select("id, full_name").in("id", docIds);
        setDoctors(data ?? []);
      }
      if (myRole !== "patient") {
        const { data: patRoles } = await supabase.from("user_roles").select("user_id").eq("role", "patient");
        const patIds = (patRoles ?? []).map((r) => r.user_id);
        if (patIds.length) {
          const { data } = await supabase.from("profiles").select("id, full_name").in("id", patIds);
          setPatients(data ?? []);
        }
      }
    })();
  }, [myRole]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctorId || !patientId || !when) return toast.error("Please fill all required fields");
    setBusy(true);
    const { error } = await supabase.from("appointments").insert({
      patient_id: patientId,
      doctor_id: doctorId,
      scheduled_at: new Date(when).toISOString(),
      reason: reason || null,
      type: type as "consultation" | "follow_up" | "procedure" | "telemedicine" | "emergency",
      created_by: myId,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Appointment booked");
    onCreated();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Book appointment</h2>
          <button type="button" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3 text-sm">
          {myRole !== "patient" && (
            <div>
              <label className="mb-1 block text-xs font-medium">Patient *</label>
              <select required value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2">
                <option value="">Select patient…</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name ?? p.id}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium">Doctor *</label>
            <select required value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2">
              <option value="">Select doctor…</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>Dr. {d.full_name ?? d.id}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Date & time *</label>
            <input required type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2">
              <option value="consultation">Consultation</option>
              <option value="follow_up">Follow-up</option>
              <option value="procedure">Procedure</option>
              <option value="telemedicine">Telemedicine</option>
              <option value="emergency">Emergency</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Reason</label>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2" placeholder="Brief reason for visit…" />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
            {busy ? "Booking…" : "Book"}
          </button>
        </div>
      </form>
    </div>
  );
}
