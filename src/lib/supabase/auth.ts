import type { Provider } from "@supabase/supabase-js";

import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { throwIfSupabaseError } from "@/lib/supabase/errors";

export const supportedOAuthProviders = ["google", "apple"] as const;

export type SupportedOAuthProvider = (typeof supportedOAuthProviders)[number];

export function isSupportedOAuthProvider(
  provider: string,
): provider is SupportedOAuthProvider {
  return supportedOAuthProviders.includes(provider as SupportedOAuthProvider);
}

export async function getCurrentSession() {
  const supabase = createBrowserClient();
  const { data, error } = await supabase.auth.getSession();

  return throwIfSupabaseError(data.session, error);
}

export async function getCurrentUser() {
  const supabase = createBrowserClient();
  const { data, error } = await supabase.auth.getUser();

  return throwIfSupabaseError(data.user, error);
}

export async function signInWithMagicLink(email: string, redirectTo: string) {
  const supabase = createBrowserClient();
  const { data, error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: redirectTo,
    },
  });

  return throwIfSupabaseError(data, error);
}

export async function signInWithOAuthProvider(
  provider: SupportedOAuthProvider,
  redirectTo: string,
) {
  const supabase = createBrowserClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider satisfies Provider,
    options: {
      redirectTo,
    },
  });

  return throwIfSupabaseError(data, error);
}

export async function signOut() {
  const supabase = createBrowserClient();
  const { error } = await supabase.auth.signOut();

  return throwIfSupabaseError(true, error);
}
