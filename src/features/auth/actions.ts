"use server";

import { redirect } from "next/navigation";

import {
  forgotPasswordSchema,
  loginSchema,
  signUpSchema,
} from "@/features/auth/schemas";
import { getApplicationOrigin } from "@/lib/auth/redirects";
import { isSupportedOAuthProvider } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

type AuthActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

function getFormString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getSafeAuthError(operation: "password-reset" | "sign-in" | "sign-up") {
  switch (operation) {
    case "sign-in":
      return "Invalid email or password.";
    case "sign-up":
      return "We could not create your account. Please review your details and try again.";
    case "password-reset":
      return "We could not send a password reset link. Please try again.";
  }
}

function getAuthCallbackUrl() {
  return new URL("/auth/callback", getApplicationOrigin()).toString();
}

async function createAuthClient() {
  try {
    return await createClient();
  } catch {
    return null;
  }
}

export async function signInWithPassword(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: getFormString(formData, "email"),
    password: getFormString(formData, "password"),
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message };
  }

  const supabase = await createAuthClient();

  if (!supabase) {
    return {
      status: "error",
      message:
        "Supabase is not configured yet. Add your environment variables.",
    };
  }

  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { status: "error", message: getSafeAuthError("sign-in") };
  }

  redirect("/");
}

export async function signUpWithPassword(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    name: getFormString(formData, "name"),
    email: getFormString(formData, "email"),
    password: getFormString(formData, "password"),
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message };
  }

  const supabase = await createAuthClient();

  if (!supabase) {
    return {
      status: "error",
      message:
        "Supabase is not configured yet. Add your environment variables.",
    };
  }

  let emailRedirectTo: string;

  try {
    emailRedirectTo = getAuthCallbackUrl();
  } catch {
    return {
      status: "error",
      message: "Authentication redirect configuration is missing.",
    };
  }

  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        display_name: parsed.data.name,
      },
      emailRedirectTo,
    },
  });

  if (error) {
    return { status: "error", message: getSafeAuthError("sign-up") };
  }

  return {
    status: "success",
    message: "Check your email to confirm your Velora account.",
  };
}

export async function requestPasswordReset(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: getFormString(formData, "email"),
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message };
  }

  const supabase = await createAuthClient();

  if (!supabase) {
    return {
      status: "error",
      message:
        "Supabase is not configured yet. Add your environment variables.",
    };
  }

  let redirectTo: string;

  try {
    redirectTo = getAuthCallbackUrl();
  } catch {
    return {
      status: "error",
      message: "Authentication redirect configuration is missing.",
    };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo,
    },
  );

  if (error) {
    return { status: "error", message: getSafeAuthError("password-reset") };
  }

  return {
    status: "success",
    message: "Password reset link sent. Check your email.",
  };
}

export async function signInWithOAuth(formData: FormData) {
  const provider = getFormString(formData, "provider");

  if (!isSupportedOAuthProvider(provider)) {
    return;
  }

  const supabase = await createAuthClient();

  if (!supabase) {
    redirect("/login?configuration=missing");
  }

  let redirectTo: string;

  try {
    redirectTo = getAuthCallbackUrl();
  } catch {
    redirect("/login?configuration=missing");
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
    },
  });

  if (error || !data.url) {
    redirect("/login?error=oauth");
  }

  redirect(data.url);
}
