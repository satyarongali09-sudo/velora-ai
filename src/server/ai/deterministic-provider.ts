import {
  AskVeloraError,
  type AiProvider,
  type AiProviderRequest,
} from "./ask-velora-core.ts";

function factsFor(
  input: AiProviderRequest,
  sources: readonly string[],
  limit = 5,
) {
  return input.authorizedContext.items
    .filter((item) => sources.includes(item.source))
    .slice(0, limit)
    .map((item) => item.content.trim())
    .filter(Boolean);
}

function answerFromFacts(
  facts: string[],
  suggestion: string,
  emptyMessage: string,
) {
  if (!facts.length) return emptyMessage;

  return [
    "Local assistant mode",
    `Facts:\n${facts.map((fact) => `- ${fact}`).join("\n")}`,
    `Suggestion: ${suggestion}`,
  ].join("\n\n");
}

/** Opt-in demo provider. It summarizes authorized context and never invents data. */
export class DeterministicVeloraProvider implements AiProvider {
  async generate(input: AiProviderRequest): Promise<unknown> {
    const question = input.question.toLowerCase();
    let answer: string;

    if (/\b(gmail|email|emails|inbox)\b/.test(question)) {
      answer = answerFromFacts(
        factsFor(input, ["email"]),
        "Open Gmail to review the full message before acting.",
        "I couldn't find matching email information in the available context.",
      );
    } else if (/\b(calendar|meeting|schedule|appointment|tomorrow)\b/.test(question)) {
      answer = answerFromFacts(
        factsFor(input, ["calendar", "task"]),
        "Protect the first open block for your highest-priority task.",
        "I couldn't find relevant schedule information in the available context.",
      );
    } else if (/\b(habit|habits|streak|consistent|consistency)\b/.test(question)) {
      answer = answerFromFacts(
        factsFor(input, ["habit"]),
        "Choose the smallest useful habit you can complete next.",
        "I couldn't find habit information in the available context.",
      );
    } else if (/\b(note|notes|memory|memories|remember|wrote|written)\b/.test(question)) {
      answer = answerFromFacts(
        factsFor(input, ["knowledge", "memory"]),
        "Open the most relevant item if you need the full original context.",
        "I couldn't find matching notes or memories in the available context.",
      );
    } else if (/\b(task|tasks|overdue|deadline|due|focus)\b/.test(question)) {
      answer = answerFromFacts(
        factsFor(input, ["task", "calendar"]),
        "Start with the most urgent unfinished item that fits your next available block.",
        "I couldn't find relevant tasks in the available context.",
      );
    } else {
      answer = answerFromFacts(
        factsFor(input, ["task", "calendar", "habit", "email", "knowledge"]),
        "Begin with the item that is time-sensitive and realistically achievable now.",
        "I couldn't find enough information in your connected data to answer that confidently.",
      );
    }

    if (!answer.trim()) {
      throw new AskVeloraError(
        "AI_MALFORMED_RESPONSE",
        "Velora could not prepare a local answer.",
      );
    }

    return {
      type: "answer",
      answer,
      actionType: null,
      payload: null,
      summary: null,
    };
  }
}

export class ResilientAiProvider implements AiProvider {
  private readonly primary: AiProvider;
  private readonly fallback: AiProvider;

  constructor(
    primary: AiProvider,
    fallback: AiProvider,
  ) {
    this.primary = primary;
    this.fallback = fallback;
  }

  async generate(input: AiProviderRequest): Promise<unknown> {
    try {
      return await this.primary.generate(input);
    } catch (error) {
      console.warn("Velora AI provider fallback activated", {
        code: error instanceof AskVeloraError ? error.code : "UNKNOWN",
        kind: error instanceof Error ? error.name : "unknown",
      });
      return this.fallback.generate(input);
    }
  }
}
