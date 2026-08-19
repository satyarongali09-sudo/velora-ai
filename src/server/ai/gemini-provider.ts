import { GoogleGenAI } from "@google/genai";

import {
  AskVeloraError,
  type AiProvider,
  type AiProviderRequest,
} from "./ask-velora-core.ts";
import { ASK_VELORA_OUTPUT_SCHEMA } from "./ask-velora-output-schema.ts";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const REQUEST_TIMEOUT_MS = 20_000;

type GeminiFailureCategory =
  | "AUTHENTICATION"
  | "INVALID_REQUEST"
  | "MODEL_UNAVAILABLE"
  | "QUOTA_OR_RATE_LIMIT"
  | "SERVICE_UNAVAILABLE"
  | "TIMEOUT"
  | "UNKNOWN";

function getGeminiFailureCategory(error: unknown): GeminiFailureCategory {
  const record =
    typeof error === "object" && error !== null
      ? (error as { status?: unknown })
      : null;
  const status = typeof record?.status === "number" ? record.status : null;
  const message = error instanceof Error ? error.message.toLowerCase() : "";

  if (status === 401 || /api.?key.*(invalid|not valid)|unauthenticated/.test(message)) {
    return "AUTHENTICATION";
  }
  if (status === 404 || /model.*not found/.test(message)) {
    return "MODEL_UNAVAILABLE";
  }
  if (status === 429 || /quota|rate limit|resource exhausted/.test(message)) {
    return "QUOTA_OR_RATE_LIMIT";
  }
  if (status === 400 || /invalid argument|invalid request/.test(message)) {
    return "INVALID_REQUEST";
  }
  if (status === 503 || /unavailable|overload/.test(message)) {
    return "SERVICE_UNAVAILABLE";
  }
  if (status === 408 || /timeout|abort/.test(message)) {
    return "TIMEOUT";
  }
  return "UNKNOWN";
}

function getGeminiConfiguration() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new AskVeloraError(
      "AI_NOT_CONFIGURED",
      "Ask Velora is not configured yet. Add GEMINI_API_KEY to enable it.",
    );
  }

  return {
    apiKey,
    model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
  };
}

function parseStructuredOutput(value: string | undefined): unknown {
  if (!value?.trim()) {
    throw new AskVeloraError(
      "AI_MALFORMED_RESPONSE",
      "Velora could not produce an answer. Please try again.",
    );
  }

  try {
    return JSON.parse(value) as unknown;
  } catch {
    throw new AskVeloraError(
      "AI_MALFORMED_RESPONSE",
      "Velora could not produce a valid response. Please try again.",
    );
  }
}

export class GeminiProvider implements AiProvider {
  async generate(input: AiProviderRequest): Promise<unknown> {
    const { apiKey, model } = getGeminiConfiguration();

    try {
      const client = new GoogleGenAI({ apiKey });
      const response = await client.models.generateContent({
        model,
        contents: input.userMessage,
        config: {
          systemInstruction: input.instructions,
          responseMimeType: "application/json",
          responseJsonSchema: ASK_VELORA_OUTPUT_SCHEMA,
          maxOutputTokens: 700,
          temperature: 0.2,
          httpOptions: { timeout: REQUEST_TIMEOUT_MS },
        },
      });

      return parseStructuredOutput(response.text);
    } catch (error) {
      if (error instanceof AskVeloraError) throw error;

      const category = getGeminiFailureCategory(error);
      console.error("Gemini request failed", {
        category,
        kind: error instanceof Error ? error.name : "unknown",
      });

      if (category === "TIMEOUT") {
        throw new AskVeloraError(
          "AI_PROVIDER_TIMEOUT",
          "Velora took too long to answer. Please try again.",
        );
      }

      throw new AskVeloraError(
        "AI_PROVIDER_FAILURE",
        "Velora is unavailable right now. Please try again.",
      );
    }
  }
}
