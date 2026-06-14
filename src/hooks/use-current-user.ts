import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { navFor, pickPrimaryRole, ROLE_LABEL, type RoleKey } from "@/components/hms/nav-config";

export function useCurrentUser() {
  const [state, setState] = useState<{
    loading: boolean;
    userId: string;
    fullName: string;
    role: RoleKey;
    roleLabel: string;
    navItems: ReturnType<typeof navFor>;
  }>({ loading: true, userId: "", fullName: "", role: "patient", roleLabel: "Patient", navItems: navFor("patient") });

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const [{ data: profile }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
      const role = pickPrimaryRole((roles?.map((r) => r.role as RoleKey)) ?? []);
      setState({
        loading: false,
        userId: user.id,
        fullName: profile?.full_name || user.email?.split("@")[0] || "User",
        role,
        roleLabel: ROLE_LABEL[role],
        navItems: navFor(role),
      });
    })();
  }, []);

  return state;
}
