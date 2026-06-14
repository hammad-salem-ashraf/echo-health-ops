import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { Users } from "lucide-react";

export const Route = createFileRoute("/_authenticated/patients")({
  head: () => ({ meta: [{ title: "Patients — MediCore" }] }),
  component: PatientsPage,
});

function PatientsPage() {
  const me = useCurrentUser();
  const [rows, setRows] = useState<Array<{ id: string; full_name: string | null; phone: string | null; appts: number; lastVisit?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (me.loading) return;
    (async () => {
      setLoading(true);
      // For doctors: only patients they have appointments with. Otherwise: all patients.
      let patientIds: string[] = [];
      if (me.role === "doctor") {
        const { data } = await supabase.from("appointments").select("patient_id").eq("doctor_id", me.userId);
        patientIds = [...new Set((data ?? []).map((d) => d.patient_id))];
      } else {
        const { data } = await supabase.from("user_roles").select("user_id").eq("role", "patient");
        patientIds = (data ?? []).map((d) => d.user_id);
      }
      if (!patientIds.length) { setRows([]); setLoading(false); return; }
      const [{ data: profs }, { data: appts }] = await Promise.all([
        supabase.from("profiles").select("id, full_name, phone").in("id", patientIds),
        supabase.from("appointments").select("patient_id, scheduled_at").in("patient_id", patientIds).order("scheduled_at", { ascending: false }),
      ]);
      const counts = new Map<string, number>();
      const last = new Map<string, string>();
      (appts ?? []).forEach((a) => {
        counts.set(a.patient_id, (counts.get(a.patient_id) ?? 0) + 1);
        if (!last.has(a.patient_id)) last.set(a.patient_id, a.scheduled_at);
      });
      setRows((profs ?? []).map((p) => ({
        id: p.id, full_name: p.full_name, phone: p.phone,
        appts: counts.get(p.id) ?? 0,
        lastVisit: last.get(p.id),
      })));
      setLoading(false);
    })();
  }, [me.loading, me.role, me.userId]);

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  const filtered = rows.filter((r) => !search || (r.full_name ?? "").toLowerCase().includes(search.toLowerCase()));

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold">Patients</h1>
        <p className="mt-1 text-muted-foreground">{rows.length} {me.role === "doctor" ? "in your care" : "registered"}</p>
      </div>

      <SectionCard title="Directory" action={
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name…" className="rounded-md border border-input bg-background px-3 py-1.5 text-sm" />
      }>
        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center">
            <Users className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
            <div className="text-sm text-muted-foreground">No patients found.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Phone</th>
                  <th className="py-2 pr-3">Visits</th>
                  <th className="py-2 pr-3">Last visit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-3 font-medium">{r.full_name ?? "—"}</td>
                    <td className="py-3 pr-3">{r.phone ?? "—"}</td>
                    <td className="py-3 pr-3">{r.appts}</td>
                    <td className="py-3 pr-3 font-mono text-xs">{r.lastVisit ? new Date(r.lastVisit).toLocaleDateString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </DashboardShell>
  );
}
