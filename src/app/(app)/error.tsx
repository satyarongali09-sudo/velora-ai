"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Keep the browser diagnostic useful without exposing server details to the UI.
    console.error("Velora workspace failed to render", {
      digest: error.digest ?? null,
    });
  }, [error.digest]);

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl items-center px-4 py-12 sm:px-6">
      <section className="surface-panel w-full p-6 sm:p-8" aria-labelledby="workspace-error-title">
        <p className="text-sm font-medium text-primary">Velora</p>
        <h1 id="workspace-error-title" className="mt-2 text-2xl font-semibold">
          This workspace needs another moment.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Your information has not been changed. Try again, or return after your connection is available.
        </p>
        <Button type="button" className="mt-6" onClick={reset}>
          Try again
        </Button>
      </section>
    </main>
  );
}
