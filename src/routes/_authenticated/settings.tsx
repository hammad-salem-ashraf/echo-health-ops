import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DashboardShell, SectionCard } from "@/components/hms/DashboardShell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — MediCore" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const me = useCurrentUser();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState("");

  useEffect(() => {
    if (me.loading) return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setEmail(user?.email ?? "");
      const { data } = await supabase.from("profiles").select("full_name, phone").eq("id", me.userId).maybeSingle();
      setFullName(data?.full_name ?? "");
      setPhone(data?.phone ?? "");
    })();
  }, [me.loading, me.userId]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ full_name: fullName, phone }).eq("id", me.userId);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Profile updated");
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return toast.error("Password must be at least 8 characters");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Password changed");
    setPw("");
  };

  if (me.loading) return <div className="grid min-h-screen place-items-center">Loading…</div>;

  return (
    <DashboardShell roleLabel={me.roleLabel} fullName={me.fullName} navItems={me.navItems}>
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold">Settings</h1>
        <p className="mt-1 text-muted-foreground">Manage your profile and account.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <SectionCard title="Profile">
          <form onSubmit={saveProfile} className="space-y-3 text-sm">
            <label className="block">Full name<input value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>
            <label className="block">Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>
            <label className="block">Email<input disabled value={email} className="mt-1 w-full rounded-md border border-input bg-secondary px-3 py-2 text-muted-foreground" /></label>
            <label className="block">Role<input disabled value={me.roleLabel} className="mt-1 w-full rounded-md border border-input bg-secondary px-3 py-2 text-muted-foreground" /></label>
            <button type="submit" disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">Save</button>
          </form>
        </SectionCard>

        <SectionCard title="Change password">
          <form onSubmit={changePassword} className="space-y-3 text-sm">
            <label className="block">New password<input type="password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2" /></label>
            <p className="text-xs text-muted-foreground">Minimum 8 characters.</p>
            <button type="submit" disabled={busy || !pw} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">Update password</button>
          </form>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}
