import { CalendarPlus, MessageCircle, Plus, Timer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardShell } from "@/features/today/components/card-shell";
import type { QuickAction } from "@/features/today/types";

const iconMap = {
  plan: CalendarPlus,
  add: Plus,
  focus: Timer,
  ask: MessageCircle,
} as const;

type QuickActionsProps = {
  actions: QuickAction[];
};

export function QuickActions({ actions }: QuickActionsProps) {
  return (
    <CardShell className="p-5">
      <h2 className="text-sm font-medium text-foreground">Quick Actions</h2>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {actions.map((action) => {
          const Icon = iconMap[action.icon];

          return (
            <Button
              key={action.label}
              type="button"
              variant="secondary"
              className="h-12 justify-start gap-2 px-3 text-left"
            >
              <Icon
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
              <span className="truncate">{action.label}</span>
            </Button>
          );
        })}
      </div>
    </CardShell>
  );
}
