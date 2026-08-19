import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type CardShellProps = {
  children: ReactNode;
  className?: string;
};

export function CardShell({ children, className }: CardShellProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border/85 bg-card/80 shadow-velora-soft backdrop-blur-xl transition duration-200 ease-out hover:border-neutral-700",
        className,
      )}
    >
      {children}
    </div>
  );
}
