import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity, Stethoscope, FlaskConical, Pill, CalendarCheck, ShieldCheck,
  Users, ArrowRight, HeartPulse, ClipboardList, Microscope, Wallet,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MediCore HMS — Hospital Management, Reimagined" },
      { name: "description", content: "An enterprise hospital management platform connecting doctors, patients, pharmacies and labs in one secure workspace." },
      { property: "og:title", content: "MediCore HMS" },
      { property: "og:description", content: "Modern hospital management platform for the whole care team." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-[image:var(--gradient-hero)] text-primary-foreground">
              <HeartPulse className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight">MediCore</span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#roles" className="hover:text-foreground">For your team</a>
            <a href="#security" className="hover:text-foreground">Security</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/auth" className="text-sm font-medium text-foreground hover:text-accent">Sign in</Link>
            <Link to="/auth" search={{ mode: "signup" }} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:opacity-95">
              Get started <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 opacity-90"
          style={{ background: "var(--gradient-hero)" }}
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,oklch(0.68_0.13_200_/_0.35),transparent_60%)]" />
        <div className="mx-auto max-w-7xl px-6 py-24 lg:py-32">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="text-primary-foreground">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                Enterprise Hospital OS
              </div>
              <h1 className="mt-6 font-display text-5xl font-bold leading-[1.05] tracking-tight md:text-6xl">
                The operating system for modern hospitals.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-white/75">
                MediCore unifies appointments, electronic medical records, pharmacy, lab,
                and billing into a single secure workspace built for the entire care team.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/auth" search={{ mode: "signup" }} className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 font-semibold text-accent-foreground shadow-[var(--shadow-glow)] hover:brightness-105">
                  Create your account <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/auth" className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-5 py-3 font-semibold text-white hover:bg-white/10">
                  Sign in
                </Link>
              </div>
              <div className="mt-10 grid max-w-md grid-cols-3 gap-6 text-white/80">
                {[
                  ["120+", "Hospitals"],
                  ["48k", "Patients"],
                  ["99.99%", "Uptime"],
                ].map(([k, v]) => (
                  <div key={v}>
                    <div className="font-display text-2xl font-bold text-white">{k}</div>
                    <div className="text-xs uppercase tracking-wider">{v}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero card */}
            <div className="relative">
              <div className="rounded-2xl border border-white/15 bg-white/95 p-5 shadow-[var(--shadow-elegant)] backdrop-blur">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">Today</div>
                    <div className="font-display text-lg font-semibold">Dr. Adeyemi · Cardiology</div>
                  </div>
                  <div className="rounded-md bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent">On shift</div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                  {[
                    { label: "Appointments", value: 14, icon: CalendarCheck },
                    { label: "Lab results", value: 6, icon: Microscope },
                    { label: "Critical", value: 2, icon: HeartPulse },
                  ].map(({ label, value, icon: Icon }) => (
                    <div key={label} className="rounded-lg bg-secondary px-3 py-3">
                      <Icon className="mx-auto h-4 w-4 text-primary" />
                      <div className="mt-2 font-display text-xl font-bold">{value}</div>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 space-y-2">
                  {[
                    ["09:30", "Ngozi Okafor", "Follow-up · Room 204"],
                    ["10:15", "James Mitchell", "Pre-op consult"],
                    ["11:00", "Aisha Bello", "Echocardiogram review"],
                  ].map(([t, n, d]) => (
                    <div key={n} className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5">
                      <div className="flex items-center gap-3">
                        <div className="font-mono text-xs text-muted-foreground">{t}</div>
                        <div>
                          <div className="text-sm font-medium">{n}</div>
                          <div className="text-xs text-muted-foreground">{d}</div>
                        </div>
                      </div>
                      <div className="h-2 w-2 rounded-full bg-success" />
                    </div>
                  ))}
                </div>
              </div>
              <div aria-hidden className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-accent/40 blur-3xl" />
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-24">
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-wider text-accent">Platform</div>
          <h2 className="mt-3 font-display text-4xl font-bold tracking-tight">Every module a modern hospital needs.</h2>
          <p className="mt-3 text-muted-foreground">From the front desk to the operating room — one workspace, one source of truth.</p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: CalendarCheck, title: "Appointments", desc: "Smart scheduling, queues, automated reminders and telemedicine." },
            { icon: ClipboardList, title: "Electronic Medical Records", desc: "Patient history, diagnoses, prescriptions and imaging in one chart." },
            { icon: Pill, title: "Pharmacy", desc: "Inventory, expiry tracking, prescription processing and suppliers." },
            { icon: FlaskConical, title: "Laboratory", desc: "Test requests, automated results and PDF reports." },
            { icon: Wallet, title: "Billing & Finance", desc: "Invoices, insurance claims, online payments and reporting." },
            { icon: Activity, title: "Real-time Analytics", desc: "Live dashboards for occupancy, revenue and operations." },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="group rounded-2xl border border-border bg-[image:var(--gradient-card)] p-6 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-elegant)]">
              <div className="grid h-11 w-11 place-items-center rounded-lg bg-primary/10 text-primary group-hover:bg-accent/15 group-hover:text-accent">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-display text-lg font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="border-y border-border bg-secondary/40">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <div className="grid gap-12 lg:grid-cols-[1fr_2fr]">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-accent">Built for teams</div>
              <h2 className="mt-3 font-display text-4xl font-bold tracking-tight">A workspace for every role.</h2>
              <p className="mt-3 text-muted-foreground">Tailored dashboards and permissions for every member of the hospital.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { icon: Stethoscope, title: "Doctors", desc: "Patient charts, prescriptions, lab orders, telehealth." },
                { icon: Users, title: "Patients", desc: "Book visits, access records, pay bills, message your care team." },
                { icon: ShieldCheck, title: "Admins", desc: "Run the hospital — staff, departments, finance, compliance." },
                { icon: HeartPulse, title: "Nurses & Staff", desc: "Ward operations, vitals, medication tracking." },
              ].map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-xl border border-border bg-card p-5">
                  <Icon className="h-5 w-5 text-accent" />
                  <h3 className="mt-3 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="mx-auto max-w-7xl px-6 py-24">
        <div className="rounded-3xl border border-border bg-[image:var(--gradient-hero)] p-10 text-primary-foreground md:p-14">
          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <ShieldCheck className="h-8 w-8 text-accent" />
              <h2 className="mt-4 font-display text-3xl font-bold md:text-4xl">Healthcare-grade security, built-in.</h2>
              <p className="mt-3 max-w-md text-white/75">
                Role-based access control, end-to-end encryption, audit trails and a
                HIPAA / GDPR-ready architecture from day one.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {["RBAC", "Encryption at rest", "Audit logs", "MFA ready", "Daily backups", "Activity monitoring"].map((t) => (
                <div key={t} className="rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm font-medium backdrop-blur">
                  {t}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-6 pb-24">
        <div className="rounded-2xl border border-border bg-card p-10 text-center">
          <h2 className="font-display text-3xl font-bold">Modernise your hospital today.</h2>
          <p className="mt-2 text-muted-foreground">Get up and running in minutes. No credit card required.</p>
          <Link to="/auth" search={{ mode: "signup" }} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground hover:opacity-95">
            Create your account <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-8 text-sm text-muted-foreground md:flex-row">
          <div className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-accent" />
            <span>© {new Date().getFullYear()} MediCore HMS</span>
          </div>
          <div className="flex gap-6">
            <a href="#" className="hover:text-foreground">Privacy</a>
            <a href="#" className="hover:text-foreground">Terms</a>
            <a href="#" className="hover:text-foreground">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
