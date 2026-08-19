import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardShell } from "@/features/today/components/card-shell";

type ErrorStateProps = {
  title: string;
  description: string;
  actionLabel?: string;
};

export function ErrorState({
  title,
  description,
  actionLabel,
}: ErrorStateProps) {
  return (
    <CardShell className="border-destructive/30 p-5">
      <div className="flex gap-3">
        <AlertCircle
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-destructive"
        />
        <div>
          <h2 className="text-sm font-medium text-foreground">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {description}
          </p>
          {actionLabel ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="mt-4"
            >
              {actionLabel}
            </Button>
          ) : null}
        </div>
      </div>
    </CardShell>
  );
}
