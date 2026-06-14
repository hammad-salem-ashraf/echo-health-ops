import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, StatCard, SectionCard } from "@/components/hms/DashboardShell";
import { navFor, pickPrimaryRole, ROLE_LABEL, type RoleKey } from "@/components/hms/nav-config";
import {
  CalendarCheck, Pill, FlaskConical, Wallet, FileText, Stethoscope,
  HeartPulse, Activity, Users, Microscope,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — MediCore" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<RoleKey>("patient");

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
      setFullName(profile?.full_name || user.email?.split("@")[0] || "User");
      setRole(pickPrimaryRole((roles?.map((r) => r.role as RoleKey)) ?? []));
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <div className="text-sm text-muted-foreground">Loading your workspace…</div>
      </div>
    );
  }

  const props = { roleLabel: ROLE_LABEL[role], fullName, navItems: navFor(role) };
  if (role === "patient") return <PatientDashboard {...props} />;
  if (role === "doctor") return <DoctorDashboard {...props} />;
  return <AdminDashboard {...props} />;
}

type ShellProps = { roleLabel: string; fullName: string; navItems: ReturnType<typeof navFor> };

/* ---------- PATIENT ---------- */
function PatientDashboard({ roleLabel, fullName, navItems }: ShellProps) {
  const [counts, setCounts] = useState({ upcoming: 0, prescriptions: 0, records: 0 });
  const [upcoming, setUpcoming] = useState<Array<{ id: string; when: string; doctor: string; reason: string }>>([]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const nowIso = new Date().toISOString();
      const [appts, presc, recs] = await Promise.all([
        supabase.from("appointments").select("id, scheduled_at, doctor_id, reason").eq("patient_id", user.id).gte("scheduled_at", nowIso).order("scheduled_at").limit(5),
        supabase.from("prescriptions").select("id", { count: "exact", head: true }).eq("patient_id", user.id).eq("status", "active"),
        supabase.from("medical_records").select("id", { count: "exact", head: true }).eq("patient_id", user.id),
      ]);
      const doctorIds = [...new Set((appts.data ?? []).map((a) => a.doctor_id))];
      const { data: docs } = doctorIds.length
        ? await supabase.from("profiles").select("id, full_name").in("id", doctorIds)
        : { data: [] as Array<{ id: string; full_name: string | null }> };
      const docMap = new Map((docs ?? []).map((d) => [d.id, d.full_name ?? "Doctor"]));
      setUpcoming((appts.data ?? []).map((a) => ({
        id: a.id,
        when: new Date(a.scheduled_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }),
        doctor: `Dr. ${docMap.get(a.doctor_id) ?? ""}`,
        reason: a.reason ?? "Consultation",
      })));
      setCounts({ upcoming: appts.data?.length ?? 0, prescriptions: presc.count ?? 0, records: recs.count ?? 0 });
    })();
  }, []);

  return (
    <DashboardShell roleLabel={roleLabel} fullName={fullName} navItems={navItems}>
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold">Hello, {fullName.split(" ")[0]} 👋</h1>
        <p className="mt-1 text-muted-foreground">Here's a snapshot of your care.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Upcoming visits" value={counts.upcoming} icon={CalendarCheck} tone="primary" />
        <StatCard label="Active prescriptions" value={counts.prescriptions} icon={Pill} tone="accent" />
        <StatCard label="Medical records" value={counts.records} icon={FileText} tone="success" />
        <StatCard label="Outstanding balance" value="$0" icon={Wallet} tone="warning" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard
            title="Upcoming appointments"
            action={<Link to="/appointments" className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Book new</Link>}
          >
            {upcoming.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">No upcoming appointments. <Link to="/appointments" className="text-accent underline">Book one →</Link></div>
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.map((a) => (
                  <li key={a.id} className="flex items-center justify-between py-3">
                    <div>
                      <div className="text-sm font-medium">{a.doctor}</div>
                      <div className="text-xs text-muted-foreground">{a.reason}</div>
                    </div>
                    <div className="text-xs font-mono text-muted-foreground">{a.when}</div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
        <SectionCard title="Health snapshot">
          {[
            ["Blood pressure", "—"],
            ["Heart rate", "—"],
            ["BMI", "—"],
            ["Last visit", "—"],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between py-2 text-sm">
              <span className="text-muted-foreground">{k}</span>
              <span className="font-semibold">{v}</span>
            </div>
          ))}
        </SectionCard>
      </div>
    </DashboardShell>
  );
}

/* ---------- DOCTOR ---------- */
function DoctorDashboard({ roleLabel, fullName, navItems }: ShellProps) {
  const [today, setToday] = useState<Array<{ id: string; time: string; patient: string; reason: string; room: string }>>([]);
  const [counts, setCounts] = useState({ today: 0, prescriptions: 0, patients: 0 });

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const end = new Date(); end.setHours(23, 59, 59, 999);
      const [appts, presc] = await Promise.all([
        supabase.from("appointments").select("id, scheduled_at, patient_id, reason, room").eq("doctor_id", user.id)
          .gte("scheduled_at", start.toISOString()).lte("scheduled_at", end.toISOString()).order("scheduled_at"),
        supabase.from("prescriptions").select("id", { count: "exact", head: true }).eq("doctor_id", user.id)
          .gte("issued_at", start.toISOString()),
      ]);
      const pids = [...new Set((appts.data ?? []).map((a) => a.patient_id))];
      const { data: pats } = pids.length
        ? await supabase.from("profiles").select("id, full_name").in("id", pids)
        : { data: [] as Array<{ id: string; full_name: string | null }> };
      const pmap = new Map((pats ?? []).map((p) => [p.id, p.full_name ?? "Patient"]));
      setToday((appts.data ?? []).map((a) => ({
        id: a.id,
        time: new Date(a.scheduled_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        patient: pmap.get(a.patient_id) ?? "Patient",
        reason: a.reason ?? "Consultation",
        room: a.room ?? "—",
      })));

      const { data: distinctPatients } = await supabase.from("appointments").select("patient_id").eq("doctor_id", user.id);
      setCounts({
        today: appts.data?.length ?? 0,
        prescriptions: presc.count ?? 0,
        patients: new Set((distinctPatients ?? []).map((d) => d.patient_id)).size,
      });
    })();
  }, []);

  return (
    <DashboardShell roleLabel={roleLabel} fullName={fullName} navItems={navItems}>
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Good day, Dr. {fullName.split(" ").slice(-1)[0]}</h1>
          <p className="mt-1 text-muted-foreground">{counts.today} patient{counts.today === 1 ? "" : "s"} on today's roster.</p>
        </div>
        <Link to="/appointments" className="hidden rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground md:inline-flex">
          View schedule
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Today's appointments" value={counts.today} icon={CalendarCheck} tone="primary" />
        <StatCard label="My patients" value={counts.patients} icon={Users} tone="accent" />
        <StatCard label="Prescriptions today" value={counts.prescriptions} icon={Pill} tone="success" />
        <StatCard label="Pending lab results" value={0} icon={Microscope} tone="warning" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Today's schedule" action={<Link to="/appointments" className="text-xs text-accent underline">All appointments</Link>}>
            {today.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">No appointments today.</div>
            ) : (
              <ul className="divide-y divide-border">
                {today.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-4">
                      <div className="font-mono text-xs text-muted-foreground">{a.time}</div>
                      <div>
                        <div className="text-sm font-medium">{a.patient}</div>
                        <div className="text-xs text-muted-foreground">{a.reason}</div>
                      </div>
                    </div>
                    <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{a.room}</span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
        <SectionCard title="Quick actions">
          <div className="space-y-2">
            <Link to="/medical-records" className="block rounded-md border border-border p-3 text-sm hover:bg-secondary">📝 New medical record</Link>
            <Link to="/prescriptions" className="block rounded-md border border-border p-3 text-sm hover:bg-secondary">💊 Write prescription</Link>
            <Link to="/patients" className="block rounded-md border border-border p-3 text-sm hover:bg-secondary">👥 View patient list</Link>
          </div>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}

/* ---------- ADMIN ---------- */
function AdminDashboard({ roleLabel, fullName, navItems }: ShellProps) {
  const [counts, setCounts] = useState({ doctors: 0, patients: 0, appointmentsToday: 0 });

  useEffect(() => {
    (async () => {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const end = new Date(); end.setHours(23, 59, 59, 999);
      const [docs, pats, appts] = await Promise.all([
        supabase.from("user_roles").select("user_id", { count: "exact", head: true }).eq("role", "doctor"),
        supabase.from("user_roles").select("user_id", { count: "exact", head: true }).eq("role", "patient"),
        supabase.from("appointments").select("id", { count: "exact", head: true })
          .gte("scheduled_at", start.toISOString()).lte("scheduled_at", end.toISOString()),
      ]);
      setCounts({ doctors: docs.count ?? 0, patients: pats.count ?? 0, appointmentsToday: appts.count ?? 0 });
    })();
  }, []);

  return (
    <DashboardShell roleLabel={roleLabel} fullName={fullName} navItems={navItems}>
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold">Operations overview</h1>
        <p className="mt-1 text-muted-foreground">Real-time pulse of your hospital.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active doctors" value={counts.doctors} icon={Stethoscope} tone="primary" />
        <StatCard label="Registered patients" value={counts.patients} icon={Users} tone="accent" />
        <StatCard label="Appointments today" value={counts.appointmentsToday} icon={CalendarCheck} tone="success" />
        <StatCard label="Bed occupancy" value="—" icon={Activity} tone="warning" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <SectionCard title="Quick links">
          <div className="space-y-2">
            <Link to="/appointments" className="block rounded-md border border-border p-3 text-sm hover:bg-secondary">📅 Manage appointments</Link>
            <Link to="/patients" className="block rounded-md border border-border p-3 text-sm hover:bg-secondary">👥 Patient directory</Link>
            <Link to="/medical-records" className="block rounded-md border border-border p-3 text-sm hover:bg-secondary">📋 Medical records</Link>
            <Link to="/prescriptions" className="block rounded-md border border-border p-3 text-sm hover:bg-secondary">💊 Prescriptions</Link>
          </div>
        </SectionCard>
        <SectionCard title="System status">
          <ul className="space-y-3 text-sm">
            <li className="flex items-center justify-between"><span className="text-muted-foreground">Database</span><span className="text-success">● Operational</span></li>
            <li className="flex items-center justify-between"><span className="text-muted-foreground">Auth</span><span className="text-success">● Operational</span></li>
            <li className="flex items-center justify-between"><span className="text-muted-foreground">API</span><span className="text-success">● Operational</span></li>
          </ul>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
