"use client";

import { useActionState } from "react";

import { signUpWithPassword } from "@/features/auth/actions";
import { AuthInput } from "@/features/auth/components/auth-input";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { FormSubmitButton } from "@/features/auth/components/form-submit-button";

const initialState = {
  status: "idle" as const,
  message: undefined,
};

export function SignUpForm() {
  const [state, formAction] = useActionState(signUpWithPassword, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <AuthInput
        id="name"
        label="Name"
        name="name"
        type="text"
        autoComplete="name"
        required
      />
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
        autoComplete="new-password"
        minLength={8}
        required
      />
      <AuthMessage status={state.status} message={state.message} />
      <FormSubmitButton
        idleLabel="Create account"
        pendingLabel="Creating account..."
      />
    </form>
  );
}
