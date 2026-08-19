import Link from "next/link";

import { AuthCard } from "@/features/auth/components/auth-card";
import { AuthQueryNotice } from "@/features/auth/components/auth-query-notice";
import { LoginForm } from "@/features/auth/components/login-form";
import { OAuthButtons } from "@/features/auth/components/oauth-buttons";

type LoginPageProps = {
  searchParams: Promise<{
    configuration?: string;
    error?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;

  return (
    <AuthCard
      eyebrow="Welcome back"
      title="Sign in to Velora"
      description="Return to your day, your notes, and the context you have chosen to keep."
      footer={
        <>
          New to Velora?{" "}
          <Link href="/sign-up" className="font-medium text-primary">
            Create an account
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        <AuthQueryNotice
          configuration={params.configuration}
          error={params.error}
        />
        <OAuthButtons />
        <LoginForm />
      </div>
    </AuthCard>
  );
}
