import assert from "node:assert/strict";
import test from "node:test";

import { buildProviderInput } from "./ask-velora-core.ts";
import {
  DeterministicVeloraProvider,
  ResilientAiProvider,
} from "./deterministic-provider.ts";

const taskContext = {
  scope: "task_help" as const,
  generatedAt: "2026-08-19T08:00:00.000Z",
  sourcesRequested: ["task" as const],
  sourcesUsed: ["task" as const],
  items: [
    {
      id: "task-1",
      source: "task" as const,
      content: "Finish Java assignment - due today at 18:00",
      relevance: "Open task with a due date",
      metadata: { priority: "high" },
    },
  ],
  budget: {
    itemCount: 1,
    characterCount: 45,
    maxItemsPerSource: 8,
    maxCharactersPerSource: 2400,
    maxTotalCharacters: 8000,
    truncated: false,
  },
};

test("local assistant answers only from authorized context", async () => {
  const result = (await new DeterministicVeloraProvider().generate(
    buildProviderInput("What tasks are due?", taskContext),
  )) as { answer: string; type: string };

  assert.equal(result.type, "answer");
  assert.match(result.answer, /Local assistant mode/);
  assert.match(result.answer, /Finish Java assignment/);
});

test("resilient provider attempts the real provider before local fallback", async () => {
  let primaryCalls = 0;
  const provider = new ResilientAiProvider(
    {
      async generate() {
        primaryCalls += 1;
        throw new Error("provider unavailable");
      },
    },
    new DeterministicVeloraProvider(),
  );

  const result = (await provider.generate(
    buildProviderInput("What should I focus on?", taskContext),
  )) as { answer: string };

  assert.equal(primaryCalls, 1);
  assert.match(result.answer, /Finish Java assignment/);
});
