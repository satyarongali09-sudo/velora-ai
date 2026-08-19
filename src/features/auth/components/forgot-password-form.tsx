"use client";

import { useActionState } from "react";

import { requestPasswordReset } from "@/features/auth/actions";
import { AuthInput } from "@/features/auth/components/auth-input";
import { AuthMessage } from "@/features/auth/components/auth-message";
import { FormSubmitButton } from "@/features/auth/components/form-submit-button";

const initialState = {
  status: "idle" as const,
  message: undefined,
};

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(
    requestPasswordReset,
    initialState,
  );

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
      <AuthMessage status={state.status} message={state.message} />
      <FormSubmitButton idleLabel="Send reset link" pendingLabel="Sending..." />
    </form>
  );
}
