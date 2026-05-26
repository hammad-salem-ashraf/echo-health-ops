import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, StatCard, SectionCard } from "@/components/hms/DashboardShell";
import {
  LayoutDashboard, Users, CalendarCheck, Pill, FlaskConical, Wallet,
  Settings, FileText, Stethoscope, HeartPulse, Activity, Building2,
  Microscope, ClipboardList,
} from "lucide-react";

type RoleKey =
  | "super_admin" | "hospital_admin" | "doctor" | "patient" | "nurse"
  | "pharmacist" | "lab_tech" | "receptionist" | "accountant";

const ROLE_LABEL: Record<RoleKey, string> = {
  super_admin: "Super Admin",
  hospital_admin: "Hospital Admin",
  doctor: "Doctor",
  patient: "Patient",
  nurse: "Nurse",
  pharmacist: "Pharmacist",
  lab_tech: "Lab Technician",
  receptionist: "Receptionist",
  accountant: "Accountant",
};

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
      // Pick highest-privilege role first
      const order: RoleKey[] = ["super_admin", "hospital_admin", "doctor", "nurse", "pharmacist", "lab_tech", "receptionist", "accountant", "patient"];
      const userRoles = (roles?.map((r) => r.role as RoleKey)) ?? [];
      setRole(order.find((r) => userRoles.includes(r)) ?? "patient");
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

  const props = { roleLabel: ROLE_LABEL[role], fullName };

  if (role === "patient") return <PatientDashboard {...props} />;
  if (role === "doctor") return <DoctorDashboard {...props} />;
  return <AdminDashboard {...props} />;
}

/* ---------- PATIENT ---------- */
function PatientDashboard({ roleLabel, fullName }: { roleLabel: string; fullName: string }) {
  return (
    <DashboardShell
      roleLabel={roleLabel}
      fullName={fullName}
      navItems={[
        { label: "Overview", icon: LayoutDashboard, active: true },
        { label: "My Appointments", icon: CalendarCheck },
        { label: "Prescriptions", icon: Pill },
        { label: "Lab Results", icon: FlaskConical },
        { label: "Medical Records", icon: FileText },
        { label: "Billing", icon: Wallet },
        { label: "Settings", icon: Settings },
      ]}
    >
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold">Hello, {fullName.split(" ")[0]} 👋</h1>
        <p className="mt-1 text-muted-foreground">Here's a snapshot of your care.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Upcoming visits" value={2} icon={CalendarCheck} tone="primary" />
        <StatCard label="Active prescriptions" value={3} icon={Pill} tone="accent" />
        <StatCard label="Pending lab results" value={1} icon={FlaskConical} tone="warning" />
        <StatCard label="Outstanding balance" value="$120" icon={Wallet} tone="destructive" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard
            title="Upcoming appointments"
            action={<button className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Book new</button>}
          >
            <ul className="divide-y divide-border">
              {[
                ["Tue, 28 May · 09:30", "Dr. Adeyemi Johnson", "Cardiology · Follow-up"],
                ["Fri, 31 May · 14:00", "Dr. Sarah Lin", "General Practice"],
              ].map(([when, who, what]) => (
                <li key={who} className="flex items-center justify-between py-3">
                  <div>
                    <div className="text-sm font-medium">{who}</div>
                    <div className="text-xs text-muted-foreground">{what}</div>
                  </div>
                  <div className="text-xs font-mono text-muted-foreground">{when}</div>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
        <SectionCard title="Health snapshot">
          {[
            ["Blood pressure", "118 / 76"],
            ["Heart rate", "72 bpm"],
            ["BMI", "23.1"],
            ["Last visit", "12 May 2026"],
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
function DoctorDashboard({ roleLabel, fullName }: { roleLabel: string; fullName: string }) {
  return (
    <DashboardShell
      roleLabel={roleLabel}
      fullName={fullName}
      navItems={[
        { label: "Overview", icon: LayoutDashboard, active: true },
        { label: "My Patients", icon: Users },
        { label: "Appointments", icon: CalendarCheck },
        { label: "Prescriptions", icon: Pill },
        { label: "Lab Requests", icon: FlaskConical },
        { label: "Medical Records", icon: FileText },
        { label: "Messages", icon: Stethoscope },
        { label: "Settings", icon: Settings },
      ]}
    >
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Good morning, Dr. {fullName.split(" ").slice(-1)[0]}</h1>
          <p className="mt-1 text-muted-foreground">14 patients on today's roster.</p>
        </div>
        <button className="hidden rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground md:inline-flex">
          Start consultation
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Today's appointments" value={14} delta="+3 vs avg" icon={CalendarCheck} tone="primary" />
        <StatCard label="Pending lab results" value={6} icon={Microscope} tone="accent" />
        <StatCard label="Critical patients" value={2} icon={HeartPulse} tone="destructive" />
        <StatCard label="Prescriptions today" value={9} icon={Pill} tone="success" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Today's schedule">
            <ul className="divide-y divide-border">
              {[
                ["09:30", "Ngozi Okafor", "Follow-up · Hypertension", "Room 204", "success"],
                ["10:15", "James Mitchell", "Pre-op consult", "Room 207", "warning"],
                ["11:00", "Aisha Bello", "Echocardiogram review", "Tele", "primary"],
                ["13:30", "Carlos Ramirez", "New patient intake", "Room 204", "success"],
                ["15:00", "Mei Tanaka", "Post-op check", "Room 211", "success"],
              ].map(([t, n, r, room, tone]) => (
                <li key={n} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-4">
                    <div className="font-mono text-xs text-muted-foreground">{t}</div>
                    <div>
                      <div className="text-sm font-medium">{n}</div>
                      <div className="text-xs text-muted-foreground">{r}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{room}</span>
                    <span className={`h-2 w-2 rounded-full ${
                      tone === "warning" ? "bg-warning" : tone === "primary" ? "bg-accent" : "bg-success"
                    }`} />
                  </div>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
        <SectionCard title="Critical alerts">
          {[
            ["Aisha Bello", "BP 168/104 · escalate"],
            ["Marcus Otieno", "Troponin elevated"],
          ].map(([n, m]) => (
            <div key={n} className="mb-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 last:mb-0">
              <div className="text-sm font-semibold text-destructive">{n}</div>
              <div className="text-xs text-muted-foreground">{m}</div>
            </div>
          ))}
        </SectionCard>
      </div>
    </DashboardShell>
  );
}

/* ---------- ADMIN (covers hospital_admin, super_admin, and other staff) ---------- */
function AdminDashboard({ roleLabel, fullName }: { roleLabel: string; fullName: string }) {
  return (
    <DashboardShell
      roleLabel={roleLabel}
      fullName={fullName}
      navItems={[
        { label: "Overview", icon: LayoutDashboard, active: true },
        { label: "Hospitals", icon: Building2 },
        { label: "Staff", icon: Users },
        { label: "Departments", icon: ClipboardList },
        { label: "Appointments", icon: CalendarCheck },
        { label: "Pharmacy", icon: Pill },
        { label: "Laboratory", icon: FlaskConical },
        { label: "Billing", icon: Wallet },
        { label: "Reports", icon: FileText },
        { label: "Settings", icon: Settings },
      ]}
    >
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold">Operations overview</h1>
        <p className="mt-1 text-muted-foreground">Real-time pulse of your hospital.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active doctors" value={48} delta="+4 this week" icon={Stethoscope} tone="primary" />
        <StatCard label="Admitted patients" value={186} icon={Users} tone="accent" />
        <StatCard label="Bed occupancy" value="72%" icon={Activity} tone="success" />
        <StatCard label="Revenue (MTD)" value="$248k" delta="+12% MoM" icon={Wallet} tone="success" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Department activity">
            <div className="space-y-4">
              {[
                ["Cardiology", 86, "primary"],
                ["Emergency", 72, "destructive"],
                ["Pediatrics", 58, "accent"],
                ["Surgery", 64, "success"],
                ["Radiology", 41, "primary"],
              ].map(([name, pct, tone]) => (
                <div key={name as string}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium">{name}</span>
                    <span className="text-muted-foreground">{pct}% capacity</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary">
                    <div
                      className={`h-full rounded-full ${
                        tone === "destructive" ? "bg-destructive" :
                        tone === "accent" ? "bg-accent" :
                        tone === "success" ? "bg-success" : "bg-primary"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
        <SectionCard title="Pending approvals">
          {[
            ["New doctor onboarding", "Dr. Priya Shah · Neurology"],
            ["Lab supplier renewal", "BioReagents Inc."],
            ["Pharmacy restock", "23 items below threshold"],
          ].map(([t, d]) => (
            <div key={t} className="mb-3 rounded-lg border border-border p-3 last:mb-0">
              <div className="text-sm font-medium">{t}</div>
              <div className="text-xs text-muted-foreground">{d}</div>
              <div className="mt-2 flex gap-2">
                <button className="rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">Approve</button>
                <button className="rounded-md border border-border px-2.5 py-1 text-xs">Review</button>
              </div>
            </div>
          ))}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <SectionCard title="Today's emergencies">
          <ul className="divide-y divide-border">
            {[
              ["08:12", "Trauma · MVA", "Bay 3"],
              ["09:47", "Cardiac arrest", "Bay 1"],
              ["11:22", "Pediatric resp.", "Bay 5"],
            ].map(([t, kind, bay]) => (
              <li key={t} className="flex items-center justify-between py-2.5 text-sm">
                <div className="flex items-center gap-3">
                  <HeartPulse className="h-4 w-4 text-destructive" />
                  <span>{kind}</span>
                </div>
                <div className="text-xs text-muted-foreground">{bay} · {t}</div>
              </li>
            ))}
          </ul>
        </SectionCard>
        <SectionCard title="Recent staff activity">
          <ul className="divide-y divide-border">
            {[
              ["Dr. Lin", "Updated 3 patient charts", "5m ago"],
              ["Nurse Khan", "Logged vitals · Ward B", "12m ago"],
              ["Pharm. Eze", "Dispensed 8 prescriptions", "23m ago"],
            ].map(([who, what, when]) => (
              <li key={who} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <div className="font-medium">{who}</div>
                  <div className="text-xs text-muted-foreground">{what}</div>
                </div>
                <div className="text-xs text-muted-foreground">{when}</div>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
