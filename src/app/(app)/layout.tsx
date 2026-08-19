import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/server";
import { ProfileService } from "@/server/services/profile-service";

type ProtectedAppLayoutProps = {
  children: ReactNode;
};

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: ProtectedAppLayoutProps) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || typeof claims?.sub !== "string") {
    redirect("/login?error=session");
  }

  let profile;

  try {
    profile = await new ProfileService(supabase).ensureProfile(claims.sub);
  } catch {
    redirect("/login?error=profile");
  }

  const email = typeof claims.email === "string" ? claims.email : null;

  return (
    <AppShell userEmail={email} profile={profile}>
      {children}
    </AppShell>
  );
}
