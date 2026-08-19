export const CONTEXT_SCOPE_VALUES = [
  "conversation",
  "daily_planning",
  "task_help",
  "project_help",
  "schedule_help",
  "habit_review",
  "finance_review",
  "health_review",
  "knowledge_lookup",
  "memory_lookup",
  "weather_review",
  "preference_review",
  "integration_review",
  "subscription_review",
  "email_review",
] as const;

export const CONTEXT_SOURCE_VALUES = [
  "task",
  "project",
  "calendar",
  "focus",
  "habit",
  "finance",
  "health",
  "knowledge",
  "memory",
  "weather",
  "preference",
  "integration",
  "subscription",
  "email",
] as const;

export type ContextScope = (typeof CONTEXT_SCOPE_VALUES)[number];
export type ContextSource = (typeof CONTEXT_SOURCE_VALUES)[number];
export type ContextMetadataValue = boolean | null | number | string;
export type ContextMetadata = Record<string, ContextMetadataValue>;

export type ContextRequest = {
  projectId?: string;
  query?: string;
  scope: ContextScope;
  sources?: ContextSource[];
  taskId?: string;
  targetDate?: string;
};

export type ContextCandidate = {
  content: string;
  id: string;
  metadata?: ContextMetadata;
  relevance: string;
  rank: number;
};

export type ContextItem = {
  content: string;
  id: string;
  metadata: ContextMetadata;
  relevance: string;
  source: ContextSource;
};

export type ContextBudget = {
  characterCount: number;
  itemCount: number;
  maxCharactersPerSource: number;
  maxItemsPerSource: number;
  maxTotalCharacters: number;
  truncated: boolean;
};

export type ContextResult = {
  budget: ContextBudget;
  generatedAt: string;
  items: ContextItem[];
  scope: ContextScope;
  sourcesRequested: ContextSource[];
  sourcesUsed: ContextSource[];
};

export type ContextScopeRule = {
  allowedSources: readonly ContextSource[];
  defaultSources: readonly ContextSource[];
  requiresProjectId?: boolean;
  requiresQuery?: boolean;
  requiresTaskId?: boolean;
};

export const CONTEXT_SCOPE_RULES: Record<ContextScope, ContextScopeRule> = {
  conversation: {
    allowedSources: [],
    defaultSources: [],
  },
  daily_planning: {
    allowedSources: [
      "task",
      "calendar",
      "weather",
      "project",
      "habit",
      "focus",
      "preference",
      "knowledge",
      "email",
    ],
    defaultSources: [
      "task",
      "calendar",
      "weather",
      "project",
      "habit",
      "focus",
    ],
  },
  task_help: {
    allowedSources: ["task", "project", "calendar", "knowledge", "memory"],
    defaultSources: ["task", "project", "calendar"],
  },
  project_help: {
    allowedSources: ["project", "task", "knowledge", "memory"],
    defaultSources: ["project", "task"],
  },
  schedule_help: {
    allowedSources: ["calendar", "task", "weather", "project"],
    defaultSources: ["calendar", "task", "weather", "project"],
  },
  habit_review: {
    allowedSources: ["habit", "focus"],
    defaultSources: ["habit", "focus"],
  },
  finance_review: {
    allowedSources: ["finance"],
    defaultSources: ["finance"],
  },
  health_review: {
    allowedSources: ["health"],
    defaultSources: ["health"],
  },
  knowledge_lookup: {
    allowedSources: ["knowledge", "memory"],
    defaultSources: ["knowledge"],
    requiresQuery: true,
  },
  memory_lookup: {
    allowedSources: ["memory"],
    defaultSources: ["memory"],
    requiresQuery: true,
  },
  weather_review: {
    allowedSources: ["weather", "calendar", "task", "memory"],
    defaultSources: ["weather", "calendar", "task", "memory"],
    requiresQuery: true,
  },
  preference_review: {
    allowedSources: ["preference", "memory"],
    defaultSources: ["preference", "memory"],
    requiresQuery: true,
  },
  integration_review: {
    allowedSources: ["integration"],
    defaultSources: ["integration"],
    requiresQuery: true,
  },
  subscription_review: {
    allowedSources: ["subscription"],
    defaultSources: ["subscription"],
    requiresQuery: true,
  },
  email_review: {
    allowedSources: ["email"],
    defaultSources: ["email"],
    requiresQuery: true,
  },
};

export type ContextSourceCollector = {
  collect(
    source: ContextSource,
    request: ContextRequest,
    userId: string,
  ): Promise<ContextCandidate[]>;
};

export type ContextObservation = {
  itemCount: number;
  scope: ContextScope;
  sourcesRequested: ContextSource[];
  sourcesUsed: ContextSource[];
  truncated: boolean;
};

export type ContextEngineOptions = {
  logger?: (observation: ContextObservation) => void;
  now?: () => Date;
};

export type ContextEngineErrorCode =
  | "CONTEXT_BUDGET_EXCEEDED"
  | "CONTEXT_RETRIEVAL_FAILED"
  | "GMAIL_MESSAGE_STORAGE_MISSING"
  | "GMAIL_NOT_CONNECTED"
  | "GMAIL_NO_SYNCED_MESSAGES"
  | "INVALID_CONTEXT_REQUEST"
  | "UNAUTHENTICATED"
  | "UNSUPPORTED_SOURCE";

export class ContextEngineError extends Error {
  readonly code: ContextEngineErrorCode;

  constructor(code: ContextEngineErrorCode, message: string) {
    super(message);
    this.name = "ContextEngineError";
    this.code = code;
  }
}

const MAX_ITEMS_PER_SOURCE = 8;
const MAX_CHARACTERS_PER_SOURCE = 2_400;
const MAX_TOTAL_CHARACTERS = 8_000;
const PRIVATE_METADATA_KEYS = new Set(["auth", "owner_id", "user_id"]);

function uniqueSources(sources: readonly ContextSource[]) {
  return [...new Set(sources)];
}

function cleanContent(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function truncate(value: string, maximum: number) {
  if (value.length <= maximum) return value;
  if (maximum < 4) return value.slice(0, maximum);

  return `${value.slice(0, maximum - 3).trimEnd()}...`;
}

function safeMetadata(metadata: ContextMetadata | undefined): ContextMetadata {
  if (!metadata) return {};

  return Object.fromEntries(
    Object.entries(metadata).filter(
      ([key, value]) =>
        !PRIVATE_METADATA_KEYS.has(key.toLocaleLowerCase()) &&
        (typeof value === "string" ||
          typeof value === "number" ||
          typeof value === "boolean" ||
          value === null),
    ),
  );
}

function resolveSources(request: ContextRequest): ContextSource[] {
  const rule = CONTEXT_SCOPE_RULES[request.scope];

  if (!rule) {
    throw new ContextEngineError(
      "INVALID_CONTEXT_REQUEST",
      "The requested context scope is not supported.",
    );
  }

  if (rule.requiresTaskId && !request.taskId) {
    throw new ContextEngineError(
      "INVALID_CONTEXT_REQUEST",
      "A task is required for this context scope.",
    );
  }

  if (rule.requiresProjectId && !request.projectId) {
    throw new ContextEngineError(
      "INVALID_CONTEXT_REQUEST",
      "A project is required for this context scope.",
    );
  }

  if (rule.requiresQuery && !request.query?.trim()) {
    throw new ContextEngineError(
      "INVALID_CONTEXT_REQUEST",
      "A search query is required for this context scope.",
    );
  }

  const sources = uniqueSources(
    request.sources?.length ? request.sources : rule.defaultSources,
  );

  for (const source of sources) {
    if (!rule.allowedSources.includes(source)) {
      throw new ContextEngineError(
        "UNSUPPORTED_SOURCE",
        `The ${source} source is not available for this context scope.`,
      );
    }

    if (
      (source === "knowledge" || source === "memory") &&
      !request.query?.trim()
    ) {
      throw new ContextEngineError(
        "INVALID_CONTEXT_REQUEST",
        `A search query is required to include ${source} context.`,
      );
    }
  }

  return sources;
}

export class ContextEngine {
  private readonly collector: ContextSourceCollector;
  private readonly now: () => Date;
  private readonly options: ContextEngineOptions;

  constructor(
    collector: ContextSourceCollector,
    options: ContextEngineOptions = {},
  ) {
    this.collector = collector;
    this.options = options;
    this.now = options.now ?? (() => new Date());
  }

  async build(userId: string, request: ContextRequest): Promise<ContextResult> {
    if (!userId) {
      throw new ContextEngineError(
        "UNAUTHENTICATED",
        "Sign in to request personal context.",
      );
    }

    const sourcesRequested = resolveSources(request);
    let candidatesBySource: Array<{
      candidates: ContextCandidate[];
      source: ContextSource;
    }>;

    try {
      candidatesBySource = await Promise.all(
        sourcesRequested.map(async (source) => ({
          source,
          candidates: await this.collector.collect(source, request, userId),
        })),
      );
    } catch (error) {
      if (error instanceof ContextEngineError) throw error;

      throw new ContextEngineError(
        "CONTEXT_RETRIEVAL_FAILED",
        "One or more context sources could not be read.",
      );
    }

    let remainingCharacters = MAX_TOTAL_CHARACTERS;
    let truncated = false;
    const items: ContextItem[] = [];
    const sourcesUsed: ContextSource[] = [];

    for (const { source, candidates } of candidatesBySource) {
      let sourceCharacters = 0;
      let sourceItems = 0;

      for (const candidate of [...candidates].sort(
        (left, right) => right.rank - left.rank,
      )) {
        if (sourceItems >= MAX_ITEMS_PER_SOURCE) {
          truncated = true;
          break;
        }

        const content = cleanContent(candidate.content);
        if (!content) continue;

        const availableCharacters = Math.min(
          MAX_CHARACTERS_PER_SOURCE - sourceCharacters,
          remainingCharacters,
        );

        if (availableCharacters <= 0) {
          truncated = true;
          break;
        }

        const normalizedContent = truncate(content, availableCharacters);
        if (normalizedContent.length < content.length) truncated = true;

        items.push({
          id: candidate.id,
          source,
          relevance: candidate.relevance,
          content: normalizedContent,
          metadata: safeMetadata(candidate.metadata),
        });
        sourceItems += 1;
        sourceCharacters += normalizedContent.length;
        remainingCharacters -= normalizedContent.length;
      }

      if (sourceItems) sourcesUsed.push(source);
    }

    const result: ContextResult = {
      scope: request.scope,
      generatedAt: this.now().toISOString(),
      sourcesRequested,
      sourcesUsed,
      items,
      budget: {
        itemCount: items.length,
        characterCount: MAX_TOTAL_CHARACTERS - remainingCharacters,
        maxItemsPerSource: MAX_ITEMS_PER_SOURCE,
        maxCharactersPerSource: MAX_CHARACTERS_PER_SOURCE,
        maxTotalCharacters: MAX_TOTAL_CHARACTERS,
        truncated,
      },
    };

    this.options.logger?.({
      scope: result.scope,
      sourcesRequested: result.sourcesRequested,
      sourcesUsed: result.sourcesUsed,
      itemCount: result.budget.itemCount,
      truncated: result.budget.truncated,
    });

    return result;
  }
}
