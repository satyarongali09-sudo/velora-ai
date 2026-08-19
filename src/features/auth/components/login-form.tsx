"use client";

import Link from "next/link";
import { useActionState } from "react";

import { signInWithPassword } from "@/features/auth/actions";
import { AuthInput } from "@/features/auth/components/auth-input";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { FormSubmitButton } from "@/features/auth/components/form-submit-button";

const initialState = {
  status: "idle" as const,
  message: undefined,
};

export function LoginForm() {
  const [state, formAction] = useActionState(signInWithPassword, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <AuthInput
        id="email"
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
      />
      <AuthInput
        id="password"
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        minLength={8}
        required
      />
      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="text-sm text-muted-foreground hover:text-primary"
        >
          Forgot password?
        </Link>
      </div>
      <AuthMessage status={state.status} message={state.message} />
      <FormSubmitButton idleLabel="Sign in" pendingLabel="Signing in..." />
    </form>
  );
}
