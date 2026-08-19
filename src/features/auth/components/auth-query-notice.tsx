import { AuthMessage } from "@/features/auth/components/auth-message";

type AuthQueryNoticeProps = {
  configuration?: string;
  error?: string;
};

export function AuthQueryNotice({
  configuration,
  error,
}: AuthQueryNoticeProps) {
  if (configuration === "missing") {
    return (
      <AuthMessage
        status="error"
        message="Supabase is not configured yet. Add your project URL and publishable or anon key to .env.local."
      />
    );
  }

  if (error === "oauth") {
    return (
      <AuthMessage
        status="error"
        message="OAuth sign-in could not be started. Check your Supabase provider settings."
      />
    );
  }

  if (error === "callback") {
    return (
      <AuthMessage
        status="error"
        message="The sign-in callback could not be completed. Please try again."
      />
    );
  }

  return null;
}
