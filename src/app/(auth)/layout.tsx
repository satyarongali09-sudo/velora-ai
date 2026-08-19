import type { ReactNode } from "react";

import { VeloraLogo } from "@/components/velora/velora-logo";

type AuthLayoutProps = {
  children: ReactNode;
};

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-md flex-col justify-center">
        <div className="mb-7 flex items-center justify-center gap-2.5">
          <VeloraLogo />
        </div>
        {children}
        <p className="mt-6 text-center text-xs leading-5 text-muted-foreground">
          Your space stays private and under your control.
        </p>
      </div>
    </main>
  );
}
