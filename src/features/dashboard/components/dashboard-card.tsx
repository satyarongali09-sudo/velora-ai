import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type DashboardCardProps = {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  tier?: "hero" | "primary" | "secondary";
};

export function DashboardCard({
  children,
  className,
  interactive,
  tier = "primary",
}: DashboardCardProps) {
  return (
    <section
      className={cn(
        "group/card relative overflow-hidden rounded-lg border border-border/90 bg-card text-card-foreground",
        "shadow-velora-soft transition-[border-color,box-shadow,transform] duration-200 ease-out",
        tier === "hero" && "bg-card",
        tier === "primary" && "bg-card",
        tier === "secondary" && "bg-secondary/35",
        interactive &&
          "hover:-translate-y-px hover:border-primary/20 hover:shadow-velora-glow active:translate-y-0 active:scale-[0.995]",
        className,
      )}
    >
      {children}
    </section>
  );
}
