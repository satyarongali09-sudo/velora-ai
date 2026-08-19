"use client";

import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CardShell } from "@/features/today/components/card-shell";
import type { MorningBrief as MorningBriefType } from "@/features/today/types";

type MorningBriefProps = {
  brief: MorningBriefType;
};

export function MorningBrief({ brief }: MorningBriefProps) {
  return (
    <CardShell className="group flex min-h-[260px] flex-col justify-between p-6">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-foreground">Morning Brief</h2>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Refresh morning brief"
            className="size-8 opacity-70 group-hover:opacity-100"
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
        <div className="mt-5 space-y-4">
          {brief.lines.map((line) => (
            <p
              key={line}
              className="text-[15px] leading-7 text-muted-foreground"
            >
              {line}
            </p>
          ))}
        </div>
      </div>
      <p className="mt-6 text-xs text-neutral-500">Updated {brief.updatedAt}</p>
    </CardShell>
  );
}
