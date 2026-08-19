"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Bell,
  Brain,
  CalendarDays,
  CheckSquare2,
  CircleDollarSign,
  ClipboardCheck,
  Command,
  CornerDownLeft,
  FolderKanban,
  HeartPulse,
  Home,
  Mail,
  MessageCircle,
  Moon,
  NotebookText,
  PlugZap,
  Plus,
  Search,
  Settings,
  Sun,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useState } from "react";

import { AskVeloraSurface } from "@/features/ai/components/ask-velora-surface";
import type { Profile } from "@/features/profile/types";
import { getProfileDisplayName } from "@/features/profile/utils";
import { useVeloraSearch } from "@/hooks/use-velora-search";
import { cn } from "@/lib/utils";
import type { SearchItem } from "@/services/search.service";
import {
  useAppStore,
  type AppModal,
  type AppModule,
} from "@/stores/use-app-store";

type AppOverlaysProps = {
  userEmail?: string | null;
  profile?: Profile | null;
};

type CommandAction = {
  description: string;
  icon: LucideIcon;
  id: string;
  module: AppModule;
  title: string;
  type: "action";
};

const commandActions: CommandAction[] = [
  {
    id: "action-create-task",
    type: "action",
    title: "Create task",
    description: "Capture a new task.",
    icon: Plus,
    module: "tasks",
  },
  {
    id: "action-today-plan",
    type: "action",
    title: "Open today's plan",
    description: "Return to what matters now.",
    icon: Home,
    module: "today",
  },
  {
    id: "action-start-focus",
    type: "action",
    title: "Start focus",
    description: "Open the focus workspace.",
    icon: ClipboardCheck,
    module: "focus",
  },
  {
    id: "action-search-email",
    type: "action",
    title: "Search email",
    description: "Open your synced Gmail workspace.",
    icon: Mail,
    module: "email",
  },
  {
    id: "action-create-note",
    type: "action",
    title: "Create note",
    description: "Open Notes to capture an idea.",
    icon: NotebookText,
    module: "knowledge",
  },
  {
    id: "action-ask-velora",
    type: "action",
    title: "Ask Velora",
    description: "Ask a grounded question about your day.",
    icon: MessageCircle,
    module: "ai",
  },
];

const commandModuleIcons: Record<AppModule, LucideIcon> = {
  today: Home,
  tasks: CheckSquare2,
  ai: MessageCircle,
  calendar: CalendarDays,
  focus: ClipboardCheck,
  knowledge: NotebookText,
  projects: FolderKanban,
  finance: CircleDollarSign,
  habits: Activity,
  health: HeartPulse,
  memory: Brain,
  email: Mail,
  integrations: PlugZap,
};

const modalCopy: Record<
  Exclude<AppModal, null>,
  { title: string; body: string }
> = {
  focus: {
    title: "Focus session ready",
    body: "Add a task to your workspace before starting a focus session.",
  },
  ask: {
    title: "Ask Velora",
    body: "Add a task or connect a source before asking Velora to reason over your day.",
  },
  capture: {
    title: "Capture note",
    body: "Your knowledge space is ready for its first note.",
  },
  calendar: {
    title: "Calendar opened",
    body: "Connect a calendar to see your events and schedule here.",
  },
  create: {
    title: "Create",
    body: "Start with a task, note, event, memory, or project. Your workspace is ready for its first entry.",
  },
};

export function AppOverlays({ userEmail, profile }: AppOverlaysProps) {
  const activePanel = useAppStore((state) => state.activePanel);
  const activeModal = useAppStore((state) => state.activeModal);
  const query = useAppStore((state) => state.query);
  const closePanel = useAppStore((state) => state.closePanel);
  const closeModal = useAppStore((state) => state.closeModal);
  const setQuery = useAppStore((state) => state.setQuery);
  const setActiveModule = useAppStore((state) => state.setActiveModule);
  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
  const setThemeState = useAppStore((state) => state.setTheme);
  const { setTheme, resolvedTheme } = useTheme();

  const search = useVeloraSearch(query);

  function updateTheme(theme: "light" | "dark") {
    setTheme(theme);
    setThemeState(theme);
  }

  return (
    <>
      <AnimatePresence>
        {activePanel ? (
          <motion.div
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={closePanel}
          >
            <motion.div
              className={cn(
                "absolute border border-border bg-card/95 shadow-velora-glow backdrop-blur-xl",
                activePanel === "command"
                  ? "inset-x-3 top-3 mx-auto max-h-[calc(100dvh-1.5rem)] max-w-[680px] overflow-hidden rounded-lg p-3 sm:top-20 sm:p-4"
                  : "right-4 top-20 w-[min(400px,calc(100vw-2rem))] rounded-lg p-5",
              )}
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onMouseDown={(event) => event.stopPropagation()}
            >
              {activePanel === "command" ? (
                <CommandPalette
                  query={query}
                  setQuery={setQuery}
                  isLoading={search.isLoading}
                  error={search.error as Error | null}
                  results={search.results}
                  setActiveModule={setActiveModule}
                  setSelectedEmailId={setSelectedEmailId}
                  closePanel={closePanel}
                />
              ) : null}
              {activePanel === "notifications" ? <NotificationsPanel /> : null}
              {activePanel === "profile" ? (
                <ProfilePanel userEmail={userEmail} profile={profile} />
              ) : null}
              {activePanel === "settings" ? (
                <SettingsPanel
                  resolvedTheme={resolvedTheme}
                  updateTheme={updateTheme}
                />
              ) : null}
              {activePanel === "assistant" ? <AssistantPanel /> : null}
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {activeModal ? (
          <motion.div
            className="fixed inset-0 z-50 grid place-items-center bg-black/20 p-4 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={closeModal}
          >
            <motion.div
              className="w-[min(520px,100%)] rounded-lg border border-border bg-card p-6 shadow-velora-glow"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.96 }}
              onMouseDown={(event) => event.stopPropagation()}
            >
              {activeModal === "ask" ? (
                <AskVeloraModal onClose={closeModal} />
              ) : (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        Action
                      </p>
                      <h2 className="mt-2 text-xl font-semibold">
                        {modalCopy[activeModal].title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      className="grid size-10 place-items-center rounded-lg bg-secondary"
                      onClick={closeModal}
                      aria-label="Close modal"
                    >
                      <X aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                  <p className="mt-5 text-sm leading-7 text-muted-foreground">
                    {modalCopy[activeModal].body}
                  </p>
                  <button
                    type="button"
                    className="mt-7 w-full rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
                    onClick={closeModal}
                  >
                    Done
                  </button>
                </>
              )}
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function CommandPalette({
  error,
  isLoading,
  query,
  setQuery,
  results,
  setActiveModule,
  setSelectedEmailId,
  closePanel,
}: {
  error: Error | null;
  isLoading: boolean;
  query: string;
  setQuery: (query: string) => void;
  results: SearchItem[];
  setActiveModule: (module: AppModule) => void;
  setSelectedEmailId: (id: string | null) => void;
  closePanel: () => void;
}) {
  const requestTaskComposer = useAppStore((state) => state.requestTaskComposer);
  const [activeIndex, setActiveIndex] = useState(0);
  const matchingActions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return commandActions;
    return commandActions.filter((item) =>
      `${item.title} ${item.description}`.toLowerCase().includes(normalized),
    );
  }, [query]);
  const items = useMemo(
    () => [
      ...matchingActions.map((item) => ({ kind: "action" as const, item })),
      ...results.map((item) => ({ kind: "result" as const, item })),
    ],
    [matchingActions, results],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query, items.length]);

  function activate(index: number) {
    const selection = items[index];
    if (!selection) return;

    if (
      selection.kind === "action" &&
      selection.item.id === "action-create-task"
    ) {
      requestTaskComposer();
    } else {
      if (selection.kind === "result" && selection.item.type === "email") {
        setSelectedEmailId(selection.item.id);
      }
      setActiveModule(selection.item.module);
    }
    closePanel();
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2">
          <Command aria-hidden="true" className="size-4 text-primary" />
          <p className="text-xs font-semibold text-foreground">Command center</p>
        </div>
        <p className="hidden text-xs text-muted-foreground sm:block">
          Navigate and act without leaving your flow
        </p>
      </div>
      <div className="flex items-center gap-3 rounded-lg border border-border/80 bg-background px-3 py-2 shadow-inner sm:px-4">
        <Search aria-hidden="true" className="size-5 text-muted-foreground" />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActiveIndex((current) =>
                items.length ? (current + 1) % items.length : 0,
              );
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((current) =>
                items.length ? (current - 1 + items.length) % items.length : 0,
              );
            }
            if (event.key === "Enter") {
              event.preventDefault();
              activate(activeIndex);
            }
            if (event.key === "Escape") closePanel();
          }}
          aria-controls="velora-command-results"
          aria-activedescendant={items[activeIndex]?.item.id}
          placeholder="Search or run a command..."
          className="h-10 min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:text-muted-foreground"
        />
        <span className="rounded-md bg-card px-2 py-1 text-xs text-muted-foreground">
          Esc
        </span>
      </div>
      <div
        id="velora-command-results"
        role="listbox"
        aria-label="Velora commands and search results"
        className="mt-3 max-h-[calc(100dvh-10rem)] space-y-1.5 overflow-auto pr-0.5 sm:max-h-[420px]"
      >
        {isLoading ? (
          <div className="rounded-lg bg-secondary p-5" role="status">
            <p className="text-sm text-muted-foreground">Searching your workspace...</p>
          </div>
        ) : error ? (
          <div className="rounded-lg bg-secondary p-5" role="alert">
            <p className="text-sm font-medium">Search is unavailable.</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Try again in a moment.</p>
          </div>
        ) : items.length ? (
          items.map(({ kind, item }, index) => {
            const ItemIcon =
              kind === "action" ? item.icon : commandModuleIcons[item.module];

            return (
              <button
              key={item.id}
              id={item.id}
              type="button"
              role="option"
              aria-selected={activeIndex === index}
              className={cn(
                "group flex w-full items-center gap-3 rounded-lg border border-transparent p-3 text-left transition-[border-color,background-color] hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                activeIndex === index &&
                  "border-primary/15 bg-accent/60 shadow-sm",
              )}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => activate(index)}
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-lg",
                  kind === "action"
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground group-hover:text-foreground",
                )}
              >
                <ItemIcon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">
                  {item.title}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {item.description}
                </span>
              </span>
              <span className="hidden rounded-md border border-border/70 bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground sm:block">
                {kind === "action"
                  ? "Action"
                  : item.type === "workspace"
                    ? item.module
                    : item.type}
              </span>
              </button>
            );
          })
        ) : (
          <div className="rounded-lg bg-secondary p-5">
            <p className="text-sm font-bold">No results found</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Try a workspace name or search for something in your saved data.
            </p>
          </div>
        )}
      </div>
      <div className="mt-3 hidden items-center justify-between border-t border-border/70 px-1 pt-3 text-[11px] text-muted-foreground sm:flex">
        <span className="inline-flex items-center gap-2">
          <ArrowUp aria-hidden="true" className="size-3" />
          <ArrowDown aria-hidden="true" className="size-3" />
          Navigate
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CornerDownLeft aria-hidden="true" className="size-3" />
          Open
        </span>
      </div>
    </div>
  );
}

function NotificationsPanel() {
  return (
    <div>
      <PanelTitle icon={Bell} title="Notifications" subtitle="Your inbox" />
      <div className="mt-5 rounded-lg bg-secondary p-5">
        <p className="text-sm font-semibold">No notifications yet</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Notifications will appear here when Velora has something real to
          share.
        </p>
      </div>
    </div>
  );
}

function ProfilePanel({
  userEmail,
  profile,
}: {
  userEmail?: string | null;
  profile?: Profile | null;
}) {
  const displayName = getProfileDisplayName(profile);

  return (
    <div>
      <PanelTitle
        icon={UserRound}
        title={displayName ?? "Your profile"}
        subtitle={userEmail ?? "Signed-in account"}
      />
      <div className="mt-5 rounded-lg bg-secondary p-4">
        <p className="text-sm font-semibold">Profile connected</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Your identity comes from your Supabase account. Preferences can be
          added when you are ready.
        </p>
      </div>
    </div>
  );
}

function SettingsPanel({
  resolvedTheme,
  updateTheme,
}: {
  resolvedTheme?: string;
  updateTheme: (theme: "light" | "dark") => void;
}) {
  return (
    <div>
      <PanelTitle
        icon={Settings}
        title="Settings"
        subtitle="Experience controls"
      />
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          className={cn(
            "rounded-lg border border-border p-4 text-left",
            resolvedTheme !== "dark"
              ? "bg-primary text-primary-foreground"
              : "bg-secondary",
          )}
          onClick={() => updateTheme("light")}
        >
          <Sun aria-hidden="true" className="mb-4 size-5" />
          Light
        </button>
        <button
          type="button"
          className={cn(
            "rounded-lg border border-border p-4 text-left",
            resolvedTheme === "dark"
              ? "bg-primary text-primary-foreground"
              : "bg-secondary",
          )}
          onClick={() => updateTheme("dark")}
        >
          <Moon aria-hidden="true" className="mb-4 size-5" />
          Dark
        </button>
      </div>
    </div>
  );
}

function AssistantPanel() {
  return (
    <div>
      <PanelTitle icon={MessageCircle} title="Ask Velora" subtitle="Read-only" />
      <AskVeloraSurface variant="panel" />
    </div>
  );
}

function AskVeloraModal({ onClose }: { onClose: () => void }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            Ask Velora
          </p>
          <h2 className="mt-2 text-xl font-semibold">
            What&apos;s on your mind?
          </h2>
        </div>
        <button
          type="button"
          className="grid size-10 place-items-center rounded-lg bg-secondary"
          onClick={onClose}
          aria-label="Close Ask Velora"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
      <AskVeloraSurface variant="modal" />
    </div>
  );
}

function PanelTitle({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-11 place-items-center rounded-lg bg-accent text-accent-foreground">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span>
        <span className="block text-lg font-semibold">{title}</span>
        <span className="block text-sm text-muted-foreground">{subtitle}</span>
      </span>
    </div>
  );
}
