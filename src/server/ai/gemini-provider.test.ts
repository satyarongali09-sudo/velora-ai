import assert from "node:assert/strict";
import test from "node:test";

import { normalizeAssistantContext } from "./assistant-context.ts";
import { ASK_VELORA_OUTPUT_SCHEMA } from "./ask-velora-output-schema.ts";
import type { AiProviderRequest } from "./ask-velora-core.ts";
import { GeminiProvider } from "./gemini-provider.ts";

const authorizedContext = {
  scope: "daily_planning" as const,
  generatedAt: "2026-08-11T00:00:00.000Z",
  sourcesRequested: [],
  sourcesUsed: [],
  items: [],
  budget: {
    itemCount: 0,
    characterCount: 0,
    maxItemsPerSource: 8,
    maxCharactersPerSource: 2400,
    maxTotalCharacters: 8000,
    truncated: false,
  },
};

const providerInput: AiProviderRequest = {
  instructions: "Use only authorized context.",
  question: "Question",
  userMessage: "Question",
  authorizedContext,
  assistantContext: normalizeAssistantContext(authorizedContext),
};

test("reports a controlled error when the server-only Gemini key is absent", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    await assert.rejects(
      new GeminiProvider().generate(providerInput),
      (error: unknown) =>
        error instanceof Error && error.message.includes("not configured"),
    );
  } finally {
    if (previousKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = previousKey;
    }
  }
});

test("requests structured JSON through the Gemini SDK and parses the response", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousFetch = globalThis.fetch;
  let requestBody: Record<string, unknown> | undefined;
  process.env.GEMINI_API_KEY = "test-key";
  globalThis.fetch = async (_input, init) => {
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    type: "answer",
                    answer: "Prioritize the outline.",
                    actionType: null,
                    payload: null,
                    summary: null,
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  try {
    const result = await new GeminiProvider().generate(providerInput);
    const generationConfig = requestBody?.generationConfig as
      Record<string, unknown> | undefined;

    assert.deepEqual(result, {
      type: "answer",
      answer: "Prioritize the outline.",
      actionType: null,
      payload: null,
      summary: null,
    });
    assert.equal(generationConfig?.responseMimeType, "application/json");
    assert.deepEqual(
      generationConfig?.responseJsonSchema,
      ASK_VELORA_OUTPUT_SCHEMA,
    );
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = previousKey;
    }
  }
});
