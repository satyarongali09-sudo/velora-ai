import assert from "node:assert/strict";
import test from "node:test";

import {
  completeDemoTask,
  createDemoTask,
  getDemoCalendarData,
  getDemoFinanceData,
  getDemoHabitData,
  getDemoHealthData,
  getDemoKnowledgeData,
  getDemoMemoryData,
  getDemoProjects,
  getDemoSubscriptionsData,
  getDemoTasks,
  mergeDemoTasks,
} from "./demo-workspace.ts";

test("demo workspace provides useful, explicitly marked module data", () => {
  const financeMetadata = getDemoFinanceData().transactions[0]?.metadata;
  const healthMetadata = getDemoHealthData().records[0]?.metadata;

  assert.ok(getDemoTasks().length >= 4);
  assert.ok(getDemoProjects().length >= 2);
  assert.ok(getDemoHabitData().habits.length >= 3);
  assert.ok(getDemoKnowledgeData().notes.length >= 2);
  assert.ok(getDemoMemoryData().memories.length >= 2);
  assert.ok(getDemoSubscriptionsData().subscriptions.length >= 2);
  assert.equal(
    typeof financeMetadata === "object" &&
      financeMetadata !== null &&
      !Array.isArray(financeMetadata) &&
      financeMetadata.demo,
    true,
  );
  assert.equal(
    typeof healthMetadata === "object" &&
      healthMetadata !== null &&
      !Array.isArray(healthMetadata) &&
      healthMetadata.demo,
    true,
  );
});

test("demo task creation and completion remain interactive", () => {
  const task = createDemoTask({
    title: "Verify demo interaction",
    description: null,
    priority: "medium",
    status: "inbox",
    dueAt: null,
    estimatedMinutes: 15,
  });
  const completed = completeDemoTask(task.id);

  assert.equal(completed.status, "completed");
  assert.ok(completed.completed_at);
  assert.ok(getDemoTasks().some((item) => item.id === task.id));
});

test("live tasks merge with the demo workspace without being replaced", () => {
  const liveTask = {
    ...getDemoTasks()[0]!,
    id: "90000000-0000-4000-8000-000000000001",
    title: "A real user task",
  };
  const merged = mergeDemoTasks([liveTask]);

  assert.equal(merged.filter((task) => task.id === liveTask.id).length, 1);
  assert.ok(merged.some((task) => task.title === "A real user task"));
  assert.ok(merged.some((task) => task.id !== liveTask.id));
});

test("demo calendar respects the requested range", () => {
  const startsAt = new Date();
  startsAt.setHours(0, 0, 0, 0);
  const endsAt = new Date(startsAt);
  endsAt.setDate(endsAt.getDate() + 2);
  const data = getDemoCalendarData({
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
  });

  assert.ok(data.events.length >= 2);
  assert.ok(data.dueTasks.length >= 2);
});
