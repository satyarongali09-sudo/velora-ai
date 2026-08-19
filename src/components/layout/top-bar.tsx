"use client";

import { Command, FlaskConical, Plus, Search, UserRound } from "lucide-react";
import { useEffect, useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { VeloraMark } from "@/components/velora/velora-logo";
import type { Profile } from "@/features/profile/types";
import {
  getProfileDisplayName,
  getProfileInitials,
} from "@/features/profile/utils";
import { useAppStore } from "@/stores/use-app-store";

type TopBarProps = {
  userEmail?: string | null;
  profile?: Profile | null;
};

export function TopBar({ userEmail, profile }: TopBarProps) {
  const openPanel = useAppStore((state) => state.openPanel);
  const requestTaskComposer = useAppStore((state) => state.requestTaskComposer);
  const displayName = getProfileDisplayName(profile);
  const initials = getProfileInitials(profile, userEmail);
  const [todayLabel, setTodayLabel] = useState("");
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  useEffect(() => {
    setTodayLabel(
      new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(new Date()),
    );
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-border/80 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] w-full max-w-[1300px] items-center justify-between gap-4 px-4 sm:px-7 lg:px-10 xl:px-12">
        <div className="min-w-0">
          <div className="flex items-center gap-2 lg:hidden">
            <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
              <VeloraMark className="size-4" />
            </span>
            <span className="text-sm font-semibold">VELORA</span>
            {demoMode ? (
              <span className="rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                DEMO
              </span>
            ) : null}
          </div>
          <p className="hidden truncate text-[13px] font-semibold sm:block">
            {displayName ? `Good morning, ${displayName}` : "Good morning"}
          </p>
          <p className="mt-0.5 hidden text-xs text-muted-foreground sm:block">
            {todayLabel || "Today"}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {demoMode ? (
            <span
              className="hidden h-8 items-center gap-1.5 rounded-lg border border-primary/15 bg-accent/70 px-2.5 text-xs font-medium text-primary md:inline-flex"
              title="Demo mode uses clearly labelled sample data when live services are unavailable."
            >
              <FlaskConical aria-hidden="true" className="size-3.5" />
              Demo workspace
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => openPanel("command")}
            className="hidden h-10 items-center gap-2 rounded-lg border border-border/90 bg-card px-3.5 text-sm text-muted-foreground shadow-sm transition-[border-color,background-color,box-shadow] hover:border-primary/20 hover:bg-secondary/50 hover:text-foreground hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:flex"
          >
            <Search aria-hidden="true" className="size-4" />
            Search
            <span className="ml-2 inline-flex items-center gap-0.5 text-xs">
              <Command aria-hidden="true" className="size-3" />K
            </span>
          </button>
          <Button
            type="button"
            size="sm"
            aria-label="New task"
            className="gap-2"
            onClick={requestTaskComposer}
          >
            <Plus aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">New task</span>
          </Button>
          <button
            type="button"
            onClick={() => openPanel("profile")}
            aria-label="Open profile"
            className="grid size-11 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Avatar className="size-9 border border-border">
              {profile?.avatar_url ? (
                <AvatarImage
                  src={profile.avatar_url}
                  alt={displayName ?? "Profile avatar"}
                />
              ) : null}
              <AvatarFallback>
                {initials || (
                  <UserRound aria-hidden="true" className="size-4" />
                )}
              </AvatarFallback>
            </Avatar>
          </button>
        </div>
      </div>
    </header>
  );
}
