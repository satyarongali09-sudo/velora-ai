import type { ReactNode } from "react";

type AuthCardProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
};

export function AuthCard({
  eyebrow,
  title,
  description,
  children,
  footer,
}: AuthCardProps) {
  return (
    <section
      aria-labelledby="auth-title"
      className="w-full rounded-lg border border-border bg-card p-6 shadow-velora-soft sm:p-8"
    >
      <div className="mb-7 text-center">
        <p className="text-sm font-medium text-primary">{eyebrow}</p>
        <h1
          id="auth-title"
          className="mt-2 text-3xl font-semibold text-foreground"
        >
          {title}
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      </div>

      {children}

      <div className="mt-8 text-center text-sm text-muted-foreground">
        {footer}
      </div>
    </section>
  );
}
