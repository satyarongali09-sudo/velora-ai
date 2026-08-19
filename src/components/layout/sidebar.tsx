"use client";

import {
  Activity,
  Brain,
  CalendarDays,
  CheckSquare2,
  CircleDollarSign,
  ClipboardCheck,
  FolderKanban,
  HeartPulse,
  Home,
  Menu,
  MessageCircle,
  Mail,
  NotebookText,
  PanelLeftClose,
  PanelLeftOpen,
  PlugZap,
  Settings,
} from "lucide-react";

import { VeloraMark } from "@/components/velora/velora-logo";
import type { Profile } from "@/features/profile/types";
import { getProfileDisplayName } from "@/features/profile/utils";
import { cn } from "@/lib/utils";
import { useAppStore, type AppModule } from "@/stores/use-app-store";
import { useSidebarStore } from "@/stores/use-sidebar-store";

const planningNavigationItems = [
  { label: "Home", module: "today", icon: Home },
  { label: "Tasks", module: "tasks", icon: CheckSquare2 },
  { label: "Calendar", module: "calendar", icon: CalendarDays },
  { label: "Focus", module: "focus", icon: ClipboardCheck },
  { label: "Habits", module: "habits", icon: Activity },
  { label: "Projects", module: "projects", icon: FolderKanban },
] as const;

const insightNavigationItems = [
  { label: "Notes", module: "knowledge", icon: NotebookText },
  { label: "Memories", module: "memory", icon: Brain },
  { label: "Ask Velora", module: "ai", icon: MessageCircle },
  { label: "Finance", module: "finance", icon: CircleDollarSign },
  { label: "Health", module: "health", icon: HeartPulse },
] as const;

const connectionNavigationItems = [
  { label: "Gmail", module: "email", icon: Mail },
  { label: "Integrations", module: "integrations", icon: PlugZap },
] as const;

export const navigationItems = [
  ...planningNavigationItems,
  ...insightNavigationItems,
  ...connectionNavigationItems,
] as const;

const mobileNavigationItems = [
  planningNavigationItems[0],
  planningNavigationItems[1],
  planningNavigationItems[2],
  insightNavigationItems[2],
] as const;

type NavigationItem = (typeof navigationItems)[number];

function NavigationButton({
  activeModule,
  item,
  isCollapsed,
  onSelect,
}: {
  activeModule: AppModule;
  item: NavigationItem;
  isCollapsed: boolean;
  onSelect: (module: AppModule) => void;
}) {
  const isActive = activeModule === item.module;

  return (
    <button
      type="button"
      aria-current={isActive ? "page" : undefined}
      aria-label={item.label}
      title={isCollapsed ? item.label : undefined}
      onClick={() => onSelect(item.module)}
      className={cn(
        "relative flex h-10 w-full items-center overflow-hidden rounded-lg text-sm font-medium transition-[background-color,color] duration-150",
        isCollapsed ? "justify-center px-0" : "gap-3 px-3",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        isActive
          ? "bg-accent text-accent-foreground after:absolute after:left-0 after:h-5 after:w-0.5 after:rounded-full after:bg-primary"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      <item.icon aria-hidden="true" className="size-4" />
      {isCollapsed ? null : <span>{item.label}</span>}
    </button>
  );
}

function NavigationGroup({
  activeModule,
  items,
  isCollapsed,
  label,
  onSelect,
}: {
  activeModule: AppModule;
  items: readonly NavigationItem[];
  isCollapsed: boolean;
  label: string;
  onSelect: (module: AppModule) => void;
}) {
  return (
    <div className="space-y-1">
      {isCollapsed ? (
        <div className="mx-auto my-3 h-px w-6 bg-border" aria-hidden="true" />
      ) : (
        <p className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase text-muted-foreground">
          {label}
        </p>
      )}
      {items.map((item) => (
        <NavigationButton
          key={item.label}
          activeModule={activeModule}
          item={item}
          isCollapsed={isCollapsed}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

export function Sidebar({ profile }: { profile?: Profile | null }) {
  const activeModule = useAppStore((state) => state.activeModule);
  const setActiveModule = useAppStore((state) => state.setActiveModule);
  const openPanel = useAppStore((state) => state.openPanel);
  const isCollapsed = useSidebarStore((state) => state.isCollapsed);
  const setCollapsed = useSidebarStore((state) => state.setCollapsed);
  const displayName = getProfileDisplayName(profile);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 border-r border-border/80 bg-card transition-[width] duration-200 lg:flex lg:flex-col",
        isCollapsed ? "w-[72px]" : "w-[236px]",
      )}
    >
      <div
        className={cn(
          "flex h-[68px] items-center border-b border-border/80",
          isCollapsed ? "justify-center px-2" : "gap-3 px-5",
        )}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <VeloraMark className="size-[18px]" />
        </span>
        {isCollapsed ? null : (
          <span className="text-sm font-semibold">VELORA</span>
        )}
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto px-3 py-2"
      >
        <NavigationGroup
          activeModule={activeModule}
          items={planningNavigationItems}
          isCollapsed={isCollapsed}
          label="Plan"
          onSelect={setActiveModule}
        />
        <NavigationGroup
          activeModule={activeModule}
          items={insightNavigationItems}
          isCollapsed={isCollapsed}
          label="Understand"
          onSelect={setActiveModule}
        />
        <NavigationGroup
          activeModule={activeModule}
          items={connectionNavigationItems}
          isCollapsed={isCollapsed}
          label="Connected"
          onSelect={setActiveModule}
        />
      </nav>

      <div className="border-t border-border p-3">
        <button
          type="button"
          aria-label="Open settings"
          title={isCollapsed ? "Settings" : undefined}
          onClick={() => openPanel("settings")}
          className={cn(
            "flex h-10 w-full items-center rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isCollapsed ? "justify-center px-0" : "gap-3 px-3",
          )}
        >
          <Settings aria-hidden="true" className="size-4" />
          {isCollapsed ? null : "Settings"}
        </button>
        {isCollapsed ? null : (
          <p className="mt-3 truncate px-3 text-xs text-muted-foreground">
            {displayName ?? "Personal workspace"}
          </p>
        )}
        <button
          type="button"
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed(!isCollapsed)}
          className={cn(
            "mt-2 flex h-9 w-full items-center rounded-lg text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isCollapsed ? "justify-center" : "gap-3 px-3",
          )}
        >
          {isCollapsed ? (
            <PanelLeftOpen aria-hidden="true" className="size-4" />
          ) : (
            <PanelLeftClose aria-hidden="true" className="size-4" />
          )}
          {isCollapsed ? null : "Collapse"}
        </button>
      </div>
    </aside>
  );
}

export function MobileNavigation() {
  const activeModule = useAppStore((state) => state.activeModule);
  const setActiveModule = useAppStore((state) => state.setActiveModule);
  const openPanel = useAppStore((state) => state.openPanel);
  const activePanel = useAppStore((state) => state.activePanel);
  const hasMoreWorkspaceActive = !mobileNavigationItems.some(
    (item) => item.module === activeModule,
  );

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-card/95 px-1.5 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-8px_24px_rgb(20_30_24/0.05)] backdrop-blur-xl lg:hidden"
    >
      <div className="grid grid-cols-5">
        {mobileNavigationItems.map((item) => {
          const isActive = activeModule === item.module;

          return (
            <button
              key={item.label}
              type="button"
              aria-current={isActive ? "page" : undefined}
              aria-label={item.label}
              onClick={() => setActiveModule(item.module)}
              className={cn(
                "flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-medium transition-colors",
                isActive
                  ? "bg-accent/70 text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <item.icon aria-hidden="true" className="size-4" />
              <span className="w-full truncate">
                {item.label.replace("Ask Velora", "Ask")}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          aria-label="More workspaces"
          aria-expanded={activePanel === "command"}
          onClick={() => openPanel("command")}
          className={cn(
            "flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-medium transition-colors",
            hasMoreWorkspaceActive
              ? "text-primary"
              : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          <Menu aria-hidden="true" className="size-4" />
          <span className="w-full truncate">More</span>
        </button>
      </div>
    </nav>
  );
}
