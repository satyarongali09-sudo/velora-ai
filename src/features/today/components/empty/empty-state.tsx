import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardShell } from "@/features/today/components/card-shell";

type EmptyStateProps = {
  title: string;
  description: string;
  actionLabel?: string;
};

export function EmptyState({
  title,
  description,
  actionLabel,
}: EmptyStateProps) {
  return (
    <CardShell className="flex min-h-48 flex-col items-center justify-center p-6 text-center">
      <div className="mb-4 flex size-10 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
        <Sparkles aria-hidden="true" className="size-4" />
      </div>
      <h2 className="text-base font-medium text-foreground">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
        {description}
      </p>
      {actionLabel ? (
        <Button type="button" size="sm" className="mt-5">
          {actionLabel}
        </Button>
      ) : null}
    </CardShell>
  );
}
