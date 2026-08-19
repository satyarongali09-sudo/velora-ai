export const integrationProviderIds = [
  "weather",
  "spotify",
  "google_calendar",
  "gmail",
  "netflix",
  "youtube",
  "google_drive",
] as const;

export type IntegrationProviderId = (typeof integrationProviderIds)[number];

export type IntegrationDefinition = {
  capabilities: string[];
  category: "context" | "media" | "planning" | "subscription" | "storage";
  description: string;
  icon: "weather" | "spotify" | "calendar" | "mail" | "play" | "drive" | "receipt";
  name: string;
  permissions: Array<{ access: string; reason: string }>;
  provider: IntegrationProviderId;
  setup: "location" | "manual" | "oauth";
};

export const integrationDefinitions: IntegrationDefinition[] = [
  {
    provider: "weather",
    name: "Weather",
    description: "Factual local forecasts for day planning.",
    icon: "weather",
    category: "context",
    setup: "location",
    capabilities: ["Current conditions", "Today and tomorrow forecasts", "Rain probability"],
    permissions: [
      {
        access: "Your chosen location",
        reason: "To request the right forecast from Open-Meteo.",
      },
    ],
  },
  {
    provider: "spotify",
    name: "Spotify",
    description: "Music context for future focus and listening insights.",
    icon: "spotify",
    category: "media",
    setup: "oauth",
    capabilities: ["Profile", "Currently playing", "Recently played", "Playlists"],
    permissions: [
      { access: "Profile", reason: "To show the account you choose to connect." },
      { access: "Listening activity", reason: "To provide optional, grounded music context." },
      { access: "Playlists", reason: "To support future focus music suggestions." },
    ],
  },
  {
    provider: "google_calendar",
    name: "Google Calendar",
    description: "Bring selected calendar events into your daily plan.",
    icon: "calendar",
    category: "planning",
    setup: "oauth",
    capabilities: ["Read selected calendars", "Read event times", "Sync availability"],
    permissions: [
      { access: "Selected calendar events", reason: "To ground planning in your actual schedule." },
    ],
  },
  {
    provider: "gmail",
    name: "Gmail",
    description: "Optional future email context, including subscription receipts.",
    icon: "mail",
    category: "context",
    setup: "oauth",
    capabilities: ["Read approved mail categories", "Detect receipts", "Create reviewable context"],
    permissions: [
      { access: "Explicitly approved mail", reason: "To find useful context without scanning more than needed." },
    ],
  },
  {
    provider: "netflix",
    name: "Netflix",
    description: "Track a subscription manually. Netflix does not offer a personal account API.",
    icon: "play",
    category: "subscription",
    setup: "manual",
    capabilities: ["Plan tracking", "Renewal reminders", "Price history"],
    permissions: [
      { access: "Manual subscription details", reason: "To calculate renewal context you choose to add." },
    ],
  },
  {
    provider: "youtube",
    name: "YouTube",
    description: "Future viewing and learning context through explicit OAuth access.",
    icon: "play",
    category: "media",
    setup: "oauth",
    capabilities: ["Profile", "Subscriptions", "Approved activity context"],
    permissions: [
      { access: "Explicitly approved YouTube data", reason: "To support future learning context." },
    ],
  },
  {
    provider: "google_drive",
    name: "Google Drive",
    description: "Future access to files you explicitly choose to connect.",
    icon: "drive",
    category: "storage",
    setup: "oauth",
    capabilities: ["List approved files", "Read chosen documents", "Create grounded knowledge context"],
    permissions: [
      { access: "Files you approve", reason: "To surface relevant knowledge without broad access." },
    ],
  },
];

export function getIntegrationDefinition(provider: string) {
  return integrationDefinitions.find((definition) => definition.provider === provider);
}
