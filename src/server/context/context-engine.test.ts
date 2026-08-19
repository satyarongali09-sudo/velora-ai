import assert from "node:assert/strict";
import test from "node:test";

import {
  ContextEngine,
  ContextEngineError,
  type ContextCandidate,
  type ContextObservation,
  type ContextSource,
  type ContextSourceCollector,
} from "./context-engine.ts";

class FakeCollector implements ContextSourceCollector {
  readonly calls: ContextSource[] = [];
  readonly ownerIds: string[] = [];
  private readonly failure: ContextSource | undefined;
  private readonly responses: Partial<
    Record<ContextSource, ContextCandidate[]>
  >;

  constructor(
    responses: Partial<Record<ContextSource, ContextCandidate[]>> = {},
    failure?: ContextSource,
  ) {
    this.responses = responses;
    this.failure = failure;
  }

  async collect(
    source: ContextSource,
    _request: Parameters<ContextSourceCollector["collect"]>[1],
    userId: string,
  ): Promise<ContextCandidate[]> {
    this.calls.push(source);
    this.ownerIds.push(userId);
    if (source === this.failure) throw new Error("Database unavailable");

    return this.responses[source] ?? [];
  }
}

test("denies context assembly without an authenticated owner", async () => {
  const engine = new ContextEngine(new FakeCollector());

  await assert.rejects(
    engine.build("", { scope: "daily_planning" }),
    (error: unknown) =>
      error instanceof ContextEngineError && error.code === "UNAUTHENTICATED",
  );
});

test("does not retrieve personal data for a conversation scope", async () => {
  const collector = new FakeCollector();
  const engine = new ContextEngine(collector);

  const result = await engine.build("user-a", { scope: "conversation" });

  assert.deepEqual(collector.calls, []);
  assert.deepEqual(result.sourcesRequested, []);
  assert.deepEqual(result.items, []);
});

test("daily planning reads its default non-sensitive sources only", async () => {
  const collector = new FakeCollector({
    task: [
      {
        id: "task-1",
        rank: 100,
        relevance: "Today",
        content: "Prepare project outline",
      },
    ],
  });
  const engine = new ContextEngine(collector, {
    now: () => new Date("2026-08-11T00:00:00.000Z"),
  });

  const result = await engine.build("user-a", { scope: "daily_planning" });

  assert.deepEqual(collector.calls.sort(), [
    "calendar",
    "focus",
    "habit",
    "project",
    "task",
    "weather",
  ]);
  assert.deepEqual(result.sourcesUsed, ["task"]);
  assert.equal(result.items[0]?.source, "task");
  assert.equal(result.items[0]?.content, "Prepare project outline");
});

test("weather review combines forecast and relevant planning sources", async () => {
  const collector = new FakeCollector({
    calendar: [
      {
        id: "calendar-2026-08-12",
        rank: 90,
        relevance: "Tomorrow at 15:00",
        content: "Outdoor meeting at 15:00.",
      },
    ],
    weather: [
      {
        id: "weather-2026-08-12",
        rank: 100,
        relevance: "Time-bound local weather forecast",
        content: "Rain probability reaches 80%. Forecast data can change.",
      },
    ],
  });
  const engine = new ContextEngine(collector);

  const result = await engine.build("user-a", {
    scope: "weather_review",
    query: "Should I go out tomorrow?",
    targetDate: "2026-08-12",
  });

  assert.deepEqual(collector.calls.sort(), [
    "calendar",
    "memory",
    "task",
    "weather",
  ]);
  assert.deepEqual([...result.sourcesUsed].sort(), ["calendar", "weather"]);
  assert.equal(result.items[0]?.source, "weather");
  assert.equal(result.items[1]?.source, "calendar");
});

test("email review reads only the bounded email source", async () => {
  const collector = new FakeCollector({
    email: [
      {
        id: "email-1",
        rank: 100,
        relevance: "Important synced email",
        content: "From college@example.edu; subject: Hackathon registration",
        metadata: { sender: "college@example.edu", importance: "high" },
      },
    ],
  });
  const engine = new ContextEngine(collector);

  const result = await engine.build("user-a", {
    scope: "email_review",
    query: "Find my hackathon email",
  });

  assert.deepEqual(collector.calls, ["email"]);
  assert.deepEqual(result.sourcesUsed, ["email"]);
  assert.equal(result.items[0]?.source, "email");
  assert.equal(result.items[0]?.metadata.sender, "college@example.edu");
});

test("rejects sensitive sources outside their explicit scopes", async () => {
  const engine = new ContextEngine(new FakeCollector());

  await assert.rejects(
    engine.build("user-a", { scope: "daily_planning", sources: ["finance"] }),
    (error: unknown) =>
      error instanceof ContextEngineError &&
      error.code === "UNSUPPORTED_SOURCE",
  );
});

test("passes the server-derived owner only to the selected source collector", async () => {
  const collector = new FakeCollector({
    finance: [
      {
        id: "finance-1",
        rank: 70,
        relevance: "Recent record",
        content: "expense: 45 INR",
      },
    ],
  });
  const engine = new ContextEngine(collector);

  const result = await engine.build("user-a", { scope: "finance_review" });

  assert.deepEqual(collector.ownerIds, ["user-a"]);
  assert.deepEqual(result.sourcesUsed, ["finance"]);
  assert.equal("user_id" in result.items[0]!, false);
});

test("enforces item and character budgets without exposing private metadata", async () => {
  const collector = new FakeCollector({
    task: Array.from({ length: 12 }, (_, index) => ({
      id: `task-${index}`,
      rank: 100 - index,
      relevance: "Today",
      content: "x".repeat(800),
      metadata: { user_id: "user-a", visible: true },
    })),
  });
  const engine = new ContextEngine(collector);

  const result = await engine.build("user-a", {
    scope: "daily_planning",
    sources: ["task"],
  });

  assert.equal(result.items.length, 3);
  assert.equal(result.budget.truncated, true);
  assert.ok(
    result.budget.characterCount <= result.budget.maxCharactersPerSource,
  );
  assert.deepEqual(result.items[0]?.metadata, { visible: true });
});

test("returns a valid empty context and only logs safe observation fields", async () => {
  const observations: ContextObservation[] = [];
  const engine = new ContextEngine(new FakeCollector(), {
    logger: (observation) => observations.push(observation),
  });

  const result = await engine.build("user-a", {
    scope: "knowledge_lookup",
    query: "exam plan",
  });

  assert.deepEqual(result.items, []);
  assert.deepEqual(result.sourcesUsed, []);
  assert.deepEqual(observations, [
    {
      scope: "knowledge_lookup",
      sourcesRequested: ["knowledge"],
      sourcesUsed: [],
      itemCount: 0,
      truncated: false,
    },
  ]);
});

test("converts source failures into a controlled context error without mutation", async () => {
  const collector = new FakeCollector({}, "calendar");
  const engine = new ContextEngine(collector);

  await assert.rejects(
    engine.build("user-a", {
      scope: "schedule_help",
      sources: ["calendar"],
    }),
    (error: unknown) =>
      error instanceof ContextEngineError &&
      error.code === "CONTEXT_RETRIEVAL_FAILED",
  );
  assert.deepEqual(collector.calls, ["calendar"]);
});
