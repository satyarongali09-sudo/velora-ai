import type {
  ContextItem,
  ContextResult,
  ContextSource,
} from "../context/context-engine.ts";

export type AssistantContextAvailability =
  | "available"
  | "connected_without_synced_data"
  | "not_requested"
  | "unavailable";

export type AssistantContextFact = {
  fact: string;
  metadata: ContextItem["metadata"];
  relevance: string;
};

export type AssistantContextSection = {
  availability: AssistantContextAvailability;
  facts: AssistantContextFact[];
};

export type AssistantContext = {
  calendarEvents: AssistantContextSection;
  connectedIntegrations: AssistantContextSection;
  financeRecords: AssistantContextSection;
  habits: AssistantContextSection;
  healthRecords: AssistantContextSection;
  importantEmails: AssistantContextSection;
  memories: AssistantContextSection;
  notes: AssistantContextSection;
  preferences: AssistantContextSection;
  scope: ContextResult["scope"];
  subscriptions: AssistantContextSection;
  tasks: AssistantContextSection;
  weather: AssistantContextSection;
};

function factsForSource(context: ContextResult, source: ContextSource) {
  return context.items
    .filter((item) => item.source === source)
    .map(({ content, metadata, relevance }) => ({
      fact: content,
      metadata,
      relevance,
    }));
}

function sectionForSource(
  context: ContextResult,
  source: ContextSource,
): AssistantContextSection {
  const facts = factsForSource(context, source);

  return {
    availability: !context.sourcesRequested.includes(source)
      ? "not_requested"
      : facts.length
        ? "available"
        : "unavailable",
    facts,
  };
}

export function normalizeAssistantContext(
  context: ContextResult,
): AssistantContext {
  const connectedIntegrations = sectionForSource(context, "integration");

  return {
    scope: context.scope,
    preferences: sectionForSource(context, "preference"),
    memories: sectionForSource(context, "memory"),
    tasks: sectionForSource(context, "task"),
    calendarEvents: sectionForSource(context, "calendar"),
    weather: sectionForSource(context, "weather"),
    habits: sectionForSource(context, "habit"),
    financeRecords: sectionForSource(context, "finance"),
    healthRecords: sectionForSource(context, "health"),
    notes: sectionForSource(context, "knowledge"),
    subscriptions: sectionForSource(context, "subscription"),
    connectedIntegrations,
    importantEmails: sectionForSource(context, "email"),
  };
}
