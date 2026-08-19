import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type MatteGlassProps = {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
};

export function MatteGlass({
  children,
  className,
  interactive,
}: MatteGlassProps) {
  return (
    <div
      className={cn(
        "bg-card/94 relative overflow-hidden rounded-lg border border-border shadow-velora-soft backdrop-blur-xl",
        "transition duration-200 ease-out",
        interactive && "hover:border-primary/20 hover:shadow-velora-glow",
        className,
      )}
    >
      {children}
    </div>
  );
}
