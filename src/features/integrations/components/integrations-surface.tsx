"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  CheckCircle2,
  CloudSun,
  Ellipsis,
  FileText,
  LoaderCircle,
  Mail,
  Music2,
  Play,
  Plus,
  RefreshCw,
  ReceiptText,
  ShieldCheck,
  Unplug,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useState,
} from "react";

import { Button } from "@/components/ui/button";
import {
  integrationDefinitions,
  type IntegrationDefinition,
} from "@/features/integrations/definitions";
import {
  getIntegrationsQueryKey,
  useIntegrationsQuery,
} from "@/features/integrations/hooks/use-integrations-query";
import type {
  GmailIntegrationDiagnostics,
  IntegrationConnection,
  IntegrationProviderAvailability,
} from "@/features/integrations/types";
import {
  getSubscriptionsQueryKey,
  useSubscriptionsQuery,
} from "@/features/subscriptions/hooks/use-subscriptions-query";
import type {
  CreateSubscriptionInput,
  UpdateSubscriptionInput,
} from "@/features/subscriptions/schemas";
import type {
  Subscription,
  SubscriptionBillingFrequency,
  SubscriptionStatus,
} from "@/features/subscriptions/types";
import type { WeatherLocation } from "@/features/weather/types";
import {
  disconnectIntegrationAction,
} from "@/server/actions/integration-actions";
import {
  syncGmailEmailsAction,
  type GmailSyncActionResult,
} from "@/server/actions/gmail-email-actions";
import {
  createSubscriptionAction,
  deleteSubscriptionAction,
  updateSubscriptionAction,
} from "@/server/actions/subscription-actions";
import { clearWeatherLocationAction } from "@/server/actions/weather-actions";
import { useAppStore } from "@/stores/use-app-store";

type IntegrationsSurfaceProps = {
  initialWeatherLocation: WeatherLocation | null;
  userId: string;
};

type IntegrationSelection = {
  connection?: IntegrationConnection;
  definition: IntegrationDefinition;
  weatherConnected: boolean;
};

const inputClassName =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring";

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
    style: "currency",
  }).format(value);
}

function formatDate(value: string | null) {
  if (!value) return "Not scheduled";

  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00.000Z`));
}

function formatDateTime(value: string | null) {
  if (!value) return "Not synced yet";

  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

function connectionFor(
  provider: string,
  connections: IntegrationConnection[],
) {
  const aliases =
    provider === "google_calendar" ? ["google_calendar", "google"] : [provider];

  return connections.find((connection) => aliases.includes(connection.provider));
}

function providerAvailability(
  provider: string,
  providers: IntegrationProviderAvailability[],
) {
  return providers.find((item) => item.provider === provider);
}

function IntegrationIcon({
  icon,
}: {
  icon: IntegrationDefinition["icon"];
}) {
  const className = "size-5";

  switch (icon) {
    case "weather":
      return <CloudSun aria-hidden="true" className={className} />;
    case "spotify":
      return <Music2 aria-hidden="true" className={className} />;
    case "calendar":
      return <CalendarDays aria-hidden="true" className={className} />;
    case "mail":
      return <Mail aria-hidden="true" className={className} />;
    case "drive":
      return <FileText aria-hidden="true" className={className} />;
    case "play":
      return <Play aria-hidden="true" className={className} />;
    case "receipt":
      return <ReceiptText aria-hidden="true" className={className} />;
  }
}

function isConnected(
  definition: IntegrationDefinition,
  connection: IntegrationConnection | undefined,
  weatherConnected: boolean,
) {
  if (definition.provider === "weather") return weatherConnected;
  return Boolean(connection && connection.status !== "revoked");
}

function statusCopy(
  definition: IntegrationDefinition,
  connection: IntegrationConnection | undefined,
  availability: IntegrationProviderAvailability | undefined,
  gmailDiagnostics: GmailIntegrationDiagnostics | undefined,
  weatherConnected: boolean,
) {
  if (definition.provider === "weather") {
    return weatherConnected ? "Connected" : "Set location";
  }

  if (connection?.status === "active") return "Connected";
  if (connection?.status === "paused") return "Paused";
  if (connection?.status === "error") return "Needs attention";
  if (connection?.status === "revoked") return "Disconnected";
  if (definition.setup === "manual") return "Manual tracking";
  if (definition.provider === "gmail" && gmailDiagnostics?.configuration === "missing") {
    return "Configuration required";
  }
  if (definition.provider === "gmail" && availability?.configured) {
    return "Ready to connect";
  }

  return "Available soon";
}

export function IntegrationsSurface({
  initialWeatherLocation,
  userId,
}: IntegrationsSurfaceProps) {
  const queryClient = useQueryClient();
  const setActiveModule = useAppStore((state) => state.setActiveModule);
  const [selected, setSelected] = useState<IntegrationSelection | null>(null);
  const [weatherConnected, setWeatherConnected] = useState(
    Boolean(initialWeatherLocation),
  );
  const [subscriptionComposerOpen, setSubscriptionComposerOpen] = useState(false);
  const [subscriptionToEdit, setSubscriptionToEdit] =
    useState<Subscription | null>(null);
  const [prefilledService, setPrefilledService] = useState<string | undefined>();
  const [actionError, setActionError] = useState<string | null>(null);
  const [gmailConnectOpen, setGmailConnectOpen] = useState(false);
  const [gmailNotice, setGmailNotice] = useState<string | null>(null);
  const integrationsQuery = useIntegrationsQuery(userId);
  const subscriptionsQuery = useSubscriptionsQuery(userId);
  const integrationsQueryKey = getIntegrationsQueryKey(userId);
  const subscriptionsQueryKey = getSubscriptionsQueryKey(userId);
  const connections = integrationsQuery.data?.connections ?? [];
  const providers = integrationsQuery.data?.providers ?? [];
  const gmailDiagnostics = integrationsQuery.data?.gmailDiagnostics;
  const subscriptions = subscriptionsQuery.data;

  const connectedDefinitions = integrationDefinitions.filter((definition) =>
    isConnected(
      definition,
      connectionFor(definition.provider, connections),
      weatherConnected,
    ),
  );
  const availableDefinitions = integrationDefinitions.filter(
    (definition) =>
      !isConnected(
        definition,
        connectionFor(definition.provider, connections),
        weatherConnected,
      ),
  );
  const readyDefinitions = availableDefinitions.filter(
    (definition) =>
      definition.provider === "weather" ||
      definition.provider === "netflix" ||
      definition.provider === "gmail",
  );
  const plannedDefinitions = availableDefinitions.filter(
    (definition) => !readyDefinitions.includes(definition),
  );

  useEffect(() => {
    const parameters = new URLSearchParams(window.location.search);
    if (parameters.get("integration") !== "gmail") return;

    if (parameters.get("status") === "connected") {
      setGmailNotice("Gmail is connected. Velora is preparing your inbox context.");
    } else if (parameters.get("error") === "sync") {
      setGmailNotice(
        "Gmail is connected, but the first sync needs attention. You can try again from Gmail.",
      );
    } else if (parameters.get("error")) {
      setGmailNotice("Gmail could not be connected. Your existing connections are unchanged.");
    }

    window.history.replaceState({}, "", window.location.pathname);
  }, []);

  function invalidateIntegrations() {
    void queryClient.invalidateQueries({ queryKey: integrationsQueryKey });
  }

  function invalidateSubscriptions() {
    void queryClient.invalidateQueries({ queryKey: subscriptionsQueryKey });
  }

  const disconnectConnection = useMutation({
    mutationFn: disconnectIntegrationAction,
    onMutate: () => setActionError(null),
    onSuccess: () => {
      setSelected(null);
      invalidateIntegrations();
    },
    onError: (error) => setActionError(error.message),
  });

  const disconnectWeather = useMutation({
    mutationFn: clearWeatherLocationAction,
    onMutate: () => setActionError(null),
    onSuccess: () => {
      setWeatherConnected(false);
      setSelected(null);
    },
    onError: (error) => setActionError(error.message),
  });

  const syncGmail = useMutation({
    mutationFn: () => syncGmailEmailsAction({ pageSize: 20 }),
    onMutate: () => {
      setActionError(null);
      setGmailNotice("Syncing Gmail. This may take a moment.");
    },
    onSuccess: (result: GmailSyncActionResult) => {
      invalidateIntegrations();
      if (result.success) {
        setGmailNotice(
          result.emailCount
            ? `Gmail synced. ${result.emailCount} ${result.emailCount === 1 ? "message" : "messages"} updated.`
            : "Gmail is up to date. No new messages were found.",
        );
        return;
      }

      setGmailNotice(result.message);
    },
    onError: () => {
      setGmailNotice(
        "Your Gmail connection is still intact. We could not retrieve new messages right now.",
      );
    },
  });

  const createSubscription = useMutation({
    mutationFn: createSubscriptionAction,
    onMutate: () => setActionError(null),
    onSuccess: () => {
      setSubscriptionComposerOpen(false);
      setSubscriptionToEdit(null);
      setPrefilledService(undefined);
      invalidateSubscriptions();
    },
    onError: (error) => setActionError(error.message),
  });

  const updateSubscription = useMutation({
    mutationFn: updateSubscriptionAction,
    onMutate: () => setActionError(null),
    onSuccess: () => {
      setSubscriptionComposerOpen(false);
      setSubscriptionToEdit(null);
      setPrefilledService(undefined);
      invalidateSubscriptions();
    },
    onError: (error) => setActionError(error.message),
  });

  const archiveSubscription = useMutation({
    mutationFn: deleteSubscriptionAction,
    onMutate: () => setActionError(null),
    onSuccess: () => {
      setSubscriptionComposerOpen(false);
      setSubscriptionToEdit(null);
      invalidateSubscriptions();
    },
    onError: (error) => setActionError(error.message),
  });

  function openSubscriptionComposer(service?: string) {
    setSubscriptionToEdit(null);
    setPrefilledService(service);
    setSubscriptionComposerOpen(true);
  }

  function submitSubscription(
    input: CreateSubscriptionInput | UpdateSubscriptionInput,
  ) {
    if ("id" in input) {
      updateSubscription.mutate(input);
      return;
    }

    createSubscription.mutate(input);
  }

  const subscriptionPending =
    createSubscription.isPending ||
    updateSubscription.isPending ||
    archiveSubscription.isPending;

  return (
    <motion.div
      className="space-y-10"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      <section aria-labelledby="integrations-heading" className="pt-3 sm:pt-6">
        <p className="text-sm font-medium text-primary">Your ecosystem</p>
        <h1
          id="integrations-heading"
          className="mt-2 text-3xl font-semibold leading-tight sm:text-4xl"
        >
          Your ecosystem
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
          Connect the services you use so Velora can understand more of your life.
        </p>
      </section>

       {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <span>{actionError}</span>
          <Button type="button" size="sm" variant="ghost" onClick={() => setActionError(null)}>
            Dismiss
          </Button>
        </div>
       ) : null}

      {gmailNotice ? (
        <div
          role="status"
          className="surface-subtle flex items-start justify-between gap-4 px-4 py-3 text-sm text-muted-foreground"
        >
          <span>{gmailNotice}</span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label="Dismiss Gmail status"
            onClick={() => setGmailNotice(null)}
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
      ) : null}

      <IntegrationSection
        title="Connected"
        description="Only services with a real connection or chosen location appear here."
      >
        {integrationsQuery.isLoading ? (
          <IntegrationSkeleton />
        ) : connectedDefinitions.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {connectedDefinitions.map((definition) => {
              const connection = connectionFor(definition.provider, connections);
              return (
                <IntegrationCard
                  key={definition.provider}
                  definition={definition}
                  connection={connection}
                  availability={providerAvailability(definition.provider, providers)}
                  gmailDiagnostics={gmailDiagnostics}
                  gmailSyncing={syncGmail.isPending}
                  weatherConnected={weatherConnected}
                  onSyncGmail={() => syncGmail.mutate()}
                  onOpenGmail={() => setActiveModule("email")}
                  onDetails={() =>
                    setSelected({ definition, connection, weatherConnected })
                  }
                  onAction={() =>
                    setSelected({ definition, connection, weatherConnected })
                  }
                />
              );
            })}
          </div>
        ) : (
          <EmptyConnectedState />
        )}
      </IntegrationSection>

      <IntegrationSection
        title="Available"
        description="Review the data and permissions before connecting anything."
      >
        {integrationsQuery.isError ? (
          <IntegrationLoadError onRetry={() => void integrationsQuery.refetch()} />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {readyDefinitions.map((definition) => {
              const connection = connectionFor(definition.provider, connections);
              return (
                <IntegrationCard
                  key={definition.provider}
                  definition={definition}
                  connection={connection}
                  availability={providerAvailability(definition.provider, providers)}
                  gmailDiagnostics={gmailDiagnostics}
                  gmailSyncing={syncGmail.isPending}
                  weatherConnected={weatherConnected}
                  onSyncGmail={() => syncGmail.mutate()}
                  onOpenGmail={() => setActiveModule("email")}
                  onDetails={() =>
                    setSelected({ definition, connection, weatherConnected })
                  }
                  onAction={() => {
                    if (definition.provider === "weather") {
                      setActiveModule("today");
                      return;
                    }

                    if (definition.provider === "netflix") {
                      openSubscriptionComposer("Netflix");
                      return;
                    }

                    if (definition.provider === "gmail") {
                      setGmailConnectOpen(true);
                      return;
                    }

                    setSelected({ definition, connection, weatherConnected });
                  }}
                />
              );
            })}
          </div>
        )}
      </IntegrationSection>

      {plannedDefinitions.length ? (
        <IntegrationSection
          title="Planned"
          description="These sources are intentionally unavailable until Velora can support them end to end."
        >
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {plannedDefinitions.map((definition) => (
              <IntegrationCard
                key={definition.provider}
                definition={definition}
                connection={connectionFor(definition.provider, connections)}
                availability={providerAvailability(definition.provider, providers)}
                gmailDiagnostics={gmailDiagnostics}
                gmailSyncing={false}
                weatherConnected={weatherConnected}
                onAction={() => setSelected({ definition, weatherConnected })}
                onDetails={() => setSelected({ definition, weatherConnected })}
                onSyncGmail={() => undefined}
                onOpenGmail={() => setActiveModule("email")}
              />
            ))}
          </div>
        </IntegrationSection>
      ) : null}

      <SubscriptionsSection
        actionError={actionError}
        data={subscriptions}
        isLoading={subscriptionsQuery.isLoading}
        isPending={subscriptionPending}
        onAdd={() => openSubscriptionComposer()}
        onArchive={(id) => archiveSubscription.mutate({ id })}
        onEdit={(subscription) => {
          setSubscriptionToEdit(subscription);
          setPrefilledService(undefined);
          setSubscriptionComposerOpen(true);
        }}
        onRetry={() => void subscriptionsQuery.refetch()}
      />

      <AnimatePresence>
        {subscriptionComposerOpen ? (
          <SubscriptionComposer
            key={subscriptionToEdit?.id ?? prefilledService ?? "new-subscription"}
            pending={subscriptionPending}
            subscription={subscriptionToEdit}
            prefilledService={prefilledService}
            onCancel={() => {
              setSubscriptionComposerOpen(false);
              setSubscriptionToEdit(null);
              setPrefilledService(undefined);
            }}
            onSubmit={submitSubscription}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {selected ? (
          <IntegrationDetailsDialog
            selection={selected}
            gmailDiagnostics={gmailDiagnostics}
            gmailSyncing={syncGmail.isPending}
            pending={disconnectConnection.isPending || disconnectWeather.isPending}
            onClose={() => setSelected(null)}
            onDisconnect={() => {
              if (selected.definition.provider === "weather") {
                disconnectWeather.mutate();
                return;
              }

              if (selected.connection) {
                disconnectConnection.mutate({ id: selected.connection.id });
              }
            }}
            onSyncGmail={() => syncGmail.mutate()}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {gmailConnectOpen ? (
          <GmailConnectionSheet
            onClose={() => setGmailConnectOpen(false)}
            onContinue={() => {
              window.location.assign("/api/integrations/gmail/connect");
            }}
          />
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

function IntegrationSection({
  children,
  description,
  title,
}: {
  children: ReactNode;
  description: string;
  title: string;
}) {
  const id = `${title.toLocaleLowerCase()}-integrations-heading`;

  return (
    <section aria-labelledby={id}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase text-muted-foreground">
            {title}
          </p>
          <h2 id={id} className="mt-2 text-xl font-semibold">
            {title === "Connected" ? "Your chosen sources" : "Ready when you are"}
          </h2>
        </div>
        <p className="max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function IntegrationCard({
  availability,
  connection,
  definition,
  gmailDiagnostics,
  gmailSyncing,
  onAction,
  onDetails,
  onOpenGmail,
  onSyncGmail,
  weatherConnected,
}: {
  availability: IntegrationProviderAvailability | undefined;
  connection: IntegrationConnection | undefined;
  definition: IntegrationDefinition;
  gmailDiagnostics: GmailIntegrationDiagnostics | undefined;
  gmailSyncing: boolean;
  onAction: () => void;
  onDetails: () => void;
  onOpenGmail: () => void;
  onSyncGmail: () => void;
  weatherConnected: boolean;
}) {
  const connected = isConnected(definition, connection, weatherConnected);
  const status = statusCopy(
    definition,
    connection,
    availability,
    gmailDiagnostics,
    weatherConnected,
  );
  const isNetflix = definition.provider === "netflix";
  const isGmail = definition.provider === "gmail";
  const gmailConfigured =
    gmailDiagnostics?.configuration === "configured" && availability?.configured;
  const gmailConnected = isGmail && connected && Boolean(connection);
  const primaryLabel = connected
    ? "Manage"
    : isNetflix
      ? "Track subscription"
      : definition.provider === "weather"
        ? "Set location"
        : isGmail
          ? "Connect Gmail"
          : "Available soon";

  return (
    <section className="surface-panel flex min-h-52 flex-col p-5">
      <div className="flex items-start justify-between gap-4">
        <span className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
          <IntegrationIcon icon={definition.icon} />
        </span>
        <span
          className={
            connected
              ? "rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
              : "rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground"
          }
        >
          {status}
        </span>
      </div>
      <div className="mt-5 flex-1">
        <h3 className="text-base font-semibold">{definition.name}</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {connection && isGmail
            ? `Connected as ${connection.display_name}`
            : definition.description}
        </p>
        {isGmail && gmailDiagnostics ? (
          <GmailConnectionState diagnostics={gmailDiagnostics} />
        ) : null}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {gmailConnected ? (
          <>
            <Button type="button" size="sm" variant="ghost" onClick={onOpenGmail}>
              Open Gmail
            </Button>
            <Button type="button" size="sm" disabled={gmailSyncing} onClick={onSyncGmail}>
              <RefreshCw aria-hidden="true" className={`mr-1.5 size-3.5 ${gmailSyncing ? "animate-spin" : ""}`} />
              {gmailSyncing ? "Syncing" : "Sync now"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onDetails}>
              Manage
            </Button>
          </>
        ) : (
          <>
            <Button type="button" size="sm" variant="ghost" onClick={onDetails}>Details</Button>
            <Button
              type="button"
              size="sm"
              variant={connected || isNetflix || definition.provider === "weather" || gmailConfigured ? "default" : "secondary"}
              disabled={!connected && !isNetflix && definition.provider !== "weather" && !gmailConfigured}
              onClick={onAction}
            >
              {primaryLabel}
            </Button>
          </>
        )}
      </div>
    </section>
  );
}

function GmailConnectionState({
  diagnostics,
}: {
  diagnostics: GmailIntegrationDiagnostics;
}) {
  if (diagnostics.configuration === "missing") {
    return (
      <div className="mt-3 border-l-2 border-amber-500/70 pl-3 text-xs leading-5 text-muted-foreground" role="status">
        <p className="font-medium text-foreground">Configuration required</p>
        <p>Gmail needs Google OAuth configuration before it can connect.</p>
        <p className="mt-1 break-words font-mono text-[11px]">
          {diagnostics.missingEnvironmentVariables.join(" · ")}
        </p>
      </div>
    );
  }

  if (diagnostics.migration === "missing") {
    return (
      <p className="mt-3 text-xs leading-5 text-amber-700 dark:text-amber-300" role="status">
        Email storage migration is required before Gmail can sync.
      </p>
    );
  }

  if (diagnostics.migration === "unknown") {
    return (
      <p className="mt-3 text-xs leading-5 text-muted-foreground" role="status">
        Email storage status could not be verified right now.
      </p>
    );
  }

  if (diagnostics.syncStatus === "reconnect_required") {
    return (
      <p className="mt-3 text-xs leading-5 text-amber-700 dark:text-amber-300" role="status">
        Gmail needs to be connected again before Velora can sync new messages.
      </p>
    );
  }

  if (diagnostics.syncStatus === "sync_failed") {
    return (
      <p className="mt-3 text-xs leading-5 text-amber-700 dark:text-amber-300" role="status">
        Sync needs attention. Your connection is still intact.
      </p>
    );
  }

  if (diagnostics.syncStatus === "ready_to_sync") {
    return (
      <p className="mt-3 text-xs leading-5 text-muted-foreground" role="status">
        Connected. Sync Gmail when you are ready to prepare email context.
      </p>
    );
  }

  if (diagnostics.syncStatus === "synced") {
    return (
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
        <span>
          <span className="block">Last synced</span>
          <span className="mt-0.5 block font-medium text-foreground">
            {formatDateTime(diagnostics.lastSyncedAt)}
          </span>
        </span>
        <span>
          <span className="block">Email context</span>
          <span className="mt-0.5 block font-medium text-foreground">
            {diagnostics.emailCount === null
              ? "Unavailable"
              : `${diagnostics.emailCount} ${diagnostics.emailCount === 1 ? "message" : "messages"}`}
          </span>
        </span>
      </div>
    );
  }

  return null;
}

function EmptyConnectedState() {
  return (
    <div className="surface-subtle px-5 py-8 text-center">
      <ShieldCheck aria-hidden="true" className="mx-auto size-5 text-primary" />
      <p className="mt-3 text-sm font-medium">Nothing is connected yet.</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Velora only shows a source here after you choose to connect it.
      </p>
    </div>
  );
}

function IntegrationSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading integrations">
      {[0, 1, 2].map((item) => (
        <div key={item} className="velora-skeleton h-52 rounded-lg" />
      ))}
    </div>
  );
}

function IntegrationLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="surface-subtle flex flex-wrap items-center justify-between gap-3 px-5 py-5" role="alert">
      <p className="text-sm text-muted-foreground">
        Connected services could not be loaded right now.
      </p>
      <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function IntegrationDetailsDialog({
  gmailDiagnostics,
  gmailSyncing,
  onClose,
  onDisconnect,
  onSyncGmail,
  pending,
  selection,
}: {
  gmailDiagnostics: GmailIntegrationDiagnostics | undefined;
  gmailSyncing: boolean;
  onClose: () => void;
  onDisconnect: () => void;
  onSyncGmail: () => void;
  pending: boolean;
  selection: IntegrationSelection;
}) {
  const { connection, definition, weatherConnected } = selection;
  const connected = isConnected(definition, connection, weatherConnected);
  const isGmail = definition.provider === "gmail";

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-black/20 p-4 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={onClose}
    >
      <motion.section
        aria-labelledby="integration-details-title"
        aria-modal="true"
        className="w-full max-w-xl rounded-lg border border-border bg-card p-5 shadow-velora-glow sm:p-6"
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
              <IntegrationIcon icon={definition.icon} />
            </span>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Integration</p>
              <h2 id="integration-details-title" className="mt-1 text-xl font-semibold">
                {definition.name}
              </h2>
            </div>
          </div>
          <Button type="button" size="icon" variant="ghost" aria-label="Close integration details" onClick={onClose}>
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold">What Velora can access</h3>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
              {definition.capabilities.map((capability) => (
                <li key={capability} className="flex gap-2">
                  <CheckCircle2 aria-hidden="true" className="mt-1 size-3.5 shrink-0 text-primary" />
                  <span>{capability}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Why it needs access</h3>
            <ul className="mt-3 space-y-3 text-sm leading-6 text-muted-foreground">
              {definition.permissions.map((permission) => (
                <li key={permission.access}>
                  <p className="font-medium text-foreground">{permission.access}</p>
                  <p>{permission.reason}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-6 border-y border-border py-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-muted-foreground">Connection</span>
            <span className="font-medium">
              {connected ? "Connected" : "Not connected"}
            </span>
          </div>
          {isGmail && gmailDiagnostics ? (
            <>
              <div className="mt-3 flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Synchronization</span>
                <span className="font-medium">
                  {gmailDiagnostics.syncStatus === "synced"
                    ? "Up to date"
                    : gmailDiagnostics.syncStatus === "sync_failed"
                      ? "Needs attention"
                      : gmailDiagnostics.syncStatus === "reconnect_required"
                        ? "Reconnect required"
                        : "Not synced yet"}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Email context</span>
                <span className="font-medium">
                  {gmailDiagnostics.emailCount === null
                    ? "Unavailable"
                    : `${gmailDiagnostics.emailCount} ${gmailDiagnostics.emailCount === 1 ? "message" : "messages"}`}
                </span>
              </div>
            </>
          ) : connection ? (
            <div className="mt-3 flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Last sync</span>
              <span className="font-medium">{formatDateTime(connection.last_synced_at)}</span>
            </div>
          ) : definition.provider === "weather" && weatherConnected ? (
            <div className="mt-3 flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Forecast updates</span>
              <span className="font-medium">On demand</span>
            </div>
          ) : null}
        </div>

        {isGmail && connected ? (
          <Button
            type="button"
            className="mt-6 w-full gap-2"
            disabled={gmailSyncing}
            onClick={onSyncGmail}
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-4 ${gmailSyncing ? "animate-spin" : ""}`}
            />
            {gmailSyncing ? "Syncing Gmail" : "Sync now"}
          </Button>
        ) : null}

        {connected ? (
          <Button
            type="button"
            variant="secondary"
            className="mt-3 w-full gap-2 text-destructive hover:text-destructive"
            disabled={pending}
            onClick={onDisconnect}
          >
            {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Unplug aria-hidden="true" className="size-4" />}
            Disconnect
          </Button>
        ) : null}
      </motion.section>
    </motion.div>
  );
}

function GmailConnectionSheet({
  onClose,
  onContinue,
}: {
  onClose: () => void;
  onContinue: () => void;
}) {
  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-black/20 p-4 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={onClose}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="gmail-connect-title"
        className="w-full max-w-xl rounded-lg border border-border bg-card p-5 shadow-velora-glow sm:p-6"
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
              <Mail aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Gmail</p>
              <h2 id="gmail-connect-title" className="mt-1 text-xl font-semibold">
                Connect Gmail
              </h2>
            </div>
          </div>
          <Button type="button" size="icon" variant="ghost" aria-label="Close Gmail connection setup" onClick={onClose}>
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>

        <p className="mt-5 text-sm leading-6 text-muted-foreground">
          Connect Gmail to Velora. You will review Google&apos;s permission screen
          before anything is connected.
        </p>

        <div className="mt-6 grid gap-5 border-y border-border py-5 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold">Velora will use Gmail to</h3>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
              <li>Understand relevant synced emails</li>
              <li>Help you search your inbox</li>
              <li>Surface important information for your review</li>
              <li>Answer questions about available email context</li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Velora will not</h3>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
              <li>Send email without your approval</li>
              <li>Delete Gmail messages</li>
              <li>Share your email or expose Gmail credentials</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            Not now
          </Button>
          <Button type="button" onClick={onContinue}>
            Continue with Google
          </Button>
        </div>
      </motion.section>
    </motion.div>
  );
}

function SubscriptionsSection({
  actionError,
  data,
  isLoading,
  isPending,
  onAdd,
  onArchive,
  onEdit,
  onRetry,
}: {
  actionError: string | null;
  data: ReturnType<typeof useSubscriptionsQuery>["data"];
  isLoading: boolean;
  isPending: boolean;
  onAdd: () => void;
  onArchive: (id: string) => void;
  onEdit: (subscription: Subscription) => void;
  onRetry: () => void;
}) {
  return (
    <section aria-labelledby="subscriptions-heading" className="border-t border-border pt-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase text-muted-foreground">Subscriptions</p>
          <h2 id="subscriptions-heading" className="mt-2 text-2xl font-semibold">
            The services you track
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Add billing details yourself. Velora does not assume access to subscription accounts.
          </p>
        </div>
        <Button type="button" className="gap-2" onClick={onAdd}>
          <Plus aria-hidden="true" className="size-4" />
          Add subscription
        </Button>
      </div>

      {isLoading ? <SubscriptionSkeleton /> : null}

      {!isLoading && !data ? (
        <div className="surface-subtle mt-6 flex flex-wrap items-center justify-between gap-3 px-5 py-5" role="alert">
          <p className="text-sm text-muted-foreground">
            Subscriptions are not ready yet. Apply the local subscriptions migration, then try again.
          </p>
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}

      {!isLoading && data ? (
        <div className="mt-6 space-y-6">
          {data.totals.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.totals.map((total) => (
                <div key={total.currency} className="surface-subtle p-4">
                  <p className="text-xs text-muted-foreground">Monthly total</p>
                  <p className="mt-2 text-xl font-semibold tabular-nums">
                    {formatMoney(total.monthlyTotal, total.currency)}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {formatMoney(total.annualEstimate, total.currency)} annual estimate
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="surface-subtle px-5 py-5">
              <p className="text-sm font-medium">No active plans to total.</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Currency totals appear after you add an active subscription.
              </p>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <SubscriptionList
              empty="No subscriptions are tracked yet."
              onArchive={onArchive}
              onEdit={onEdit}
              pending={isPending}
              subscriptions={data.subscriptions}
            />
            <div className="space-y-6">
              <SubscriptionAside title="Upcoming renewals">
                {data.upcomingRenewals.length ? (
                  <ul className="divide-y divide-border">
                    {data.upcomingRenewals.map((subscription) => (
                      <li key={subscription.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                        <span>
                          <span className="block text-sm font-medium">{subscription.service}</span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {formatDate(subscription.next_billing_date)}
                          </span>
                        </span>
                        <span className="text-sm font-medium tabular-nums">
                          {formatMoney(Number(subscription.price), subscription.currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyAside copy="Add a next billing date to see renewals here." />
                )}
              </SubscriptionAside>

              <SubscriptionAside title="Recent price changes">
                {data.priceChanges.length ? (
                  <ul className="divide-y divide-border">
                    {data.priceChanges.map((change) => (
                      <li key={change.subscriptionId} className="py-3 first:pt-0 last:pb-0">
                        <p className="text-sm font-medium">{change.service}</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {formatMoney(change.previousPrice, change.previousCurrency)} to {formatMoney(change.currentPrice, change.currency)}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyAside copy="Price changes will appear after a tracked plan is updated." />
                )}
              </SubscriptionAside>
            </div>
          </div>
        </div>
      ) : null}

      {actionError ? <p className="sr-only">{actionError}</p> : null}
    </section>
  );
}

function SubscriptionList({
  empty,
  onArchive,
  onEdit,
  pending,
  subscriptions,
}: {
  empty: string;
  onArchive: (id: string) => void;
  onEdit: (subscription: Subscription) => void;
  pending: boolean;
  subscriptions: Subscription[];
}) {
  return (
    <div className="surface-panel p-5">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-base font-semibold">Tracked subscriptions</h3>
        <span className="text-xs text-muted-foreground">{subscriptions.length}</span>
      </div>
      {subscriptions.length ? (
        <ul className="mt-4 divide-y divide-border">
          {subscriptions.map((subscription) => (
            <li key={subscription.id} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                <ReceiptText aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{subscription.service}</span>
                <span className="mt-1 block truncate text-xs text-muted-foreground">
                  {[subscription.plan, subscription.billing_frequency]
                    .filter(Boolean)
                    .join(" / ")}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-sm font-medium tabular-nums">
                  {formatMoney(Number(subscription.price), subscription.currency)}
                </span>
                <span className="mt-1 block text-xs capitalize text-muted-foreground">{subscription.status}</span>
              </span>
              <div className="flex shrink-0 gap-1">
                <Button type="button" size="icon" variant="ghost" aria-label={`Edit ${subscription.service}`} onClick={() => onEdit(subscription)}>
                  <Ellipsis aria-hidden="true" className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={`Archive ${subscription.service}`}
                  disabled={pending}
                  onClick={() => onArchive(subscription.id)}
                >
                  <X aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="surface-subtle mt-4 px-4 py-8 text-center">
          <p className="text-sm font-medium">{empty}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Start with the services you want Velora to help you remember.
          </p>
        </div>
      )}
    </div>
  );
}

function SubscriptionAside({ children, title }: { children: ReactNode; title: string }) {
  return (
    <div className="surface-subtle p-5">
      <h3 className="text-base font-semibold">{title}</h3>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function EmptyAside({ copy }: { copy: string }) {
  return <p className="text-sm leading-6 text-muted-foreground">{copy}</p>;
}

function SubscriptionSkeleton() {
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2" role="status" aria-label="Loading subscriptions">
      {[0, 1].map((item) => (
        <div key={item} className="velora-skeleton h-28 rounded-lg" />
      ))}
    </div>
  );
}

function SubscriptionComposer({
  onCancel,
  onSubmit,
  pending,
  prefilledService,
  subscription,
}: {
  onCancel: () => void;
  onSubmit: (input: CreateSubscriptionInput | UpdateSubscriptionInput) => void;
  pending: boolean;
  prefilledService?: string;
  subscription: Subscription | null;
}) {
  const [service, setService] = useState(subscription?.service ?? prefilledService ?? "");
  const [plan, setPlan] = useState(subscription?.plan ?? "");
  const [price, setPrice] = useState(subscription ? String(subscription.price) : "");
  const [currency, setCurrency] = useState(subscription?.currency ?? "USD");
  const [billingFrequency, setBillingFrequency] = useState<SubscriptionBillingFrequency>(subscription?.billing_frequency ?? "monthly");
  const [nextBillingDate, setNextBillingDate] = useState(subscription?.next_billing_date ?? "");
  const [startDate, setStartDate] = useState(subscription?.start_date ?? "");
  const [status, setStatus] = useState<SubscriptionStatus>(subscription?.status ?? "active");
  const [category, setCategory] = useState(subscription?.category ?? "");
  const [notes, setNotes] = useState(subscription?.notes ?? "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const values = {
      billingFrequency,
      category: category || null,
      currency,
      nextBillingDate: nextBillingDate || null,
      notes: notes || null,
      plan: plan || null,
      price: Number(price),
      service,
      startDate: startDate || null,
      status,
    };

    if (subscription) {
      onSubmit({ id: subscription.id, ...values });
      return;
    }

    onSubmit(values);
  }

  return (
    <motion.form
      className="surface-panel fixed inset-x-4 bottom-4 z-40 mx-auto max-w-4xl p-5 shadow-velora-glow sm:bottom-6 sm:p-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={submit}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Manual subscription</p>
          <h2 className="mt-1 text-xl font-semibold">
            {subscription ? `Edit ${subscription.service}` : "Add a subscription"}
          </h2>
        </div>
        <Button type="button" size="icon" variant="ghost" aria-label="Close subscription editor" onClick={onCancel}>
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="lg:col-span-2">
          <span className="sr-only">Service</span>
          <input autoFocus required value={service} maxLength={160} onChange={(event) => setService(event.target.value)} placeholder="Service" className={inputClassName} />
        </label>
        <label>
          <span className="sr-only">Plan</span>
          <input value={plan} maxLength={160} onChange={(event) => setPlan(event.target.value)} placeholder="Plan (optional)" className={inputClassName} />
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select value={status} onChange={(event) => setStatus(event.target.value as SubscriptionStatus)} className={inputClassName}>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Price</span>
          <input required type="number" min="0.01" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Price" className={inputClassName} />
        </label>
        <label>
          <span className="sr-only">Currency</span>
          <input required maxLength={3} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} placeholder="USD" className={`${inputClassName} uppercase`} />
        </label>
        <label>
          <span className="sr-only">Billing frequency</span>
          <select value={billingFrequency} onChange={(event) => setBillingFrequency(event.target.value as SubscriptionBillingFrequency)} className={inputClassName}>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="yearly">Yearly</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Next billing date</span>
          <input type="date" value={nextBillingDate} onChange={(event) => setNextBillingDate(event.target.value)} className={inputClassName} />
        </label>
        <label>
          <span className="sr-only">Start date</span>
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={inputClassName} />
        </label>
        <label>
          <span className="sr-only">Category</span>
          <input value={category} maxLength={120} onChange={(event) => setCategory(event.target.value)} placeholder="Category (optional)" className={inputClassName} />
        </label>
        <label className="sm:col-span-2">
          <span className="sr-only">Notes</span>
          <input value={notes} maxLength={2_000} onChange={(event) => setNotes(event.target.value)} placeholder="Notes (optional)" className={inputClassName} />
        </label>
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={pending || !service.trim() || Number(price) <= 0 || currency.length !== 3} className="gap-2">
          {pending ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
          {subscription ? "Save changes" : "Add subscription"}
        </Button>
      </div>
    </motion.form>
  );
}
