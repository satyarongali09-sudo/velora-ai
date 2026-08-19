import "server-only";

import type { CalendarData, CalendarRange } from "@/features/calendar/types";
import type { CreateTaskInput, UpdateTaskInput } from "@/features/tasks/schemas";
import type { FinanceData } from "@/features/finance/types";
import type { FocusData } from "@/features/focus/types";
import type { HabitData } from "@/features/habits/types";
import type { HealthData } from "@/features/health/types";
import type { KnowledgeData } from "@/features/knowledge/types";
import type { MemoryData } from "@/features/memory/types";
import type { ProjectDetail, ProjectSummary } from "@/features/projects/types";
import type { SubscriptionsData } from "@/features/subscriptions/types";
import type { Task } from "@/features/tasks/types";

const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";
const DEMO_PROJECT_IDS = {
  velora: "20000000-0000-4000-8000-000000000001",
  semester: "20000000-0000-4000-8000-000000000002",
} as const;

function demoId(group: number, sequence: number) {
  return `${group}0000000-0000-4000-8000-${String(sequence).padStart(12, "0")}`;
}

function dateAt(dayOffset: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  return date.toISOString().slice(0, 10);
}

function timeAt(dayOffset: number, hour: number, minute = 0) {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  return date.toISOString();
}

function createdAt(daysAgo: number) {
  return timeAt(-daysAgo, 9);
}

function initialTasks(): Task[] {
  return [
    {
      id: demoId(1, 1),
      user_id: DEMO_USER_ID,
      project_id: DEMO_PROJECT_IDS.velora,
      parent_task_id: null,
      title: "Finish the Velora production demo checklist",
      description: "Verify the command center, Ask Velora, and the responsive workspace.",
      status: "in_progress",
      priority: "critical",
      due_at: timeAt(0, 18),
      scheduled_start_at: timeAt(0, 14),
      scheduled_end_at: timeAt(0, 14, 50),
      estimated_minutes: 50,
      sort_order: 10,
      completed_at: null,
      deleted_at: null,
      created_at: createdAt(4),
      updated_at: createdAt(0),
    },
    {
      id: demoId(1, 2),
      user_id: DEMO_USER_ID,
      project_id: DEMO_PROJECT_IDS.semester,
      parent_task_id: null,
      title: "Submit the Java assignment",
      description: "Include the source code and short design note.",
      status: "planned",
      priority: "high",
      due_at: timeAt(1, 18),
      scheduled_start_at: timeAt(0, 16),
      scheduled_end_at: timeAt(0, 16, 45),
      estimated_minutes: 45,
      sort_order: 20,
      completed_at: null,
      deleted_at: null,
      created_at: createdAt(3),
      updated_at: createdAt(1),
    },
    {
      id: demoId(1, 3),
      user_id: DEMO_USER_ID,
      project_id: DEMO_PROJECT_IDS.velora,
      parent_task_id: null,
      title: "Review mobile navigation spacing",
      description: "Check 390px and 768px layouts before the demo.",
      status: "planned",
      priority: "medium",
      due_at: timeAt(0, 20),
      scheduled_start_at: null,
      scheduled_end_at: null,
      estimated_minutes: 25,
      sort_order: 30,
      completed_at: null,
      deleted_at: null,
      created_at: createdAt(2),
      updated_at: createdAt(1),
    },
    {
      id: demoId(1, 4),
      user_id: DEMO_USER_ID,
      project_id: null,
      parent_task_id: null,
      title: "Reply to the internship briefing email",
      description: "Confirm attendance and prepare an updated resume.",
      status: "inbox",
      priority: "high",
      due_at: timeAt(1, 12),
      scheduled_start_at: null,
      scheduled_end_at: null,
      estimated_minutes: 15,
      sort_order: 40,
      completed_at: null,
      deleted_at: null,
      created_at: createdAt(1),
      updated_at: createdAt(1),
    },
    {
      id: demoId(1, 5),
      user_id: DEMO_USER_ID,
      project_id: DEMO_PROJECT_IDS.velora,
      parent_task_id: null,
      title: "Run the production build",
      description: null,
      status: "completed",
      priority: "high",
      due_at: timeAt(0, 11),
      scheduled_start_at: null,
      scheduled_end_at: null,
      estimated_minutes: 20,
      sort_order: 50,
      completed_at: timeAt(0, 11, 20),
      deleted_at: null,
      created_at: createdAt(2),
      updated_at: timeAt(0, 11, 20),
    },
  ];
}

let taskStore: Map<string, Task> | null = null;

function getTaskStore() {
  taskStore ??= new Map(initialTasks().map((task) => [task.id, task]));
  return taskStore;
}

function copyTask(task: Task): Task {
  return { ...task };
}

export function getDemoTasks(): Task[] {
  return [...getTaskStore().values()]
    .filter((task) => task.deleted_at === null)
    .sort((left, right) => left.sort_order - right.sort_order)
    .map(copyTask);
}

export function mergeDemoTasks(tasks: Task[]): Task[] {
  const liveTaskIds = new Set(tasks.map((task) => task.id));

  return [
    ...tasks.map(copyTask),
    ...getDemoTasks().filter((task) => !liveTaskIds.has(task.id)),
  ].sort((left, right) => left.sort_order - right.sort_order);
}

export function isDemoTaskId(id: string) {
  return getTaskStore().has(id) || id.startsWith("10000000-");
}

export function createDemoTask(input: CreateTaskInput): Task {
  const now = new Date().toISOString();
  const task: Task = {
    id: crypto.randomUUID(),
    user_id: DEMO_USER_ID,
    project_id: input.projectId ?? null,
    parent_task_id: null,
    title: input.title,
    description: input.description ?? null,
    status: input.status,
    priority: input.priority,
    due_at: input.dueAt ?? null,
    scheduled_start_at: null,
    scheduled_end_at: null,
    estimated_minutes: input.estimatedMinutes ?? null,
    sort_order: getTaskStore().size * 10 + 10,
    completed_at: input.status === "completed" ? now : null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  };

  getTaskStore().set(task.id, task);
  return copyTask(task);
}

export function updateDemoTask(input: UpdateTaskInput): Task {
  const existing = getTaskStore().get(input.id);
  if (!existing) throw new Error("That demo task is no longer available.");

  const updated: Task = {
    ...existing,
    title: input.title ?? existing.title,
    description:
      input.description === undefined ? existing.description : input.description,
    priority: input.priority ?? existing.priority,
    status: input.status ?? existing.status,
    due_at: input.dueAt === undefined ? existing.due_at : input.dueAt,
    estimated_minutes:
      input.estimatedMinutes === undefined
        ? existing.estimated_minutes
        : input.estimatedMinutes,
    completed_at:
      input.status === "completed"
        ? new Date().toISOString()
        : input.status === undefined
          ? existing.completed_at
          : null,
    updated_at: new Date().toISOString(),
  };

  getTaskStore().set(updated.id, updated);
  return copyTask(updated);
}

export function completeDemoTask(id: string): Task {
  return updateDemoTask({ id, status: "completed" });
}

export function deleteDemoTask(id: string) {
  const existing = getTaskStore().get(id);
  if (!existing) throw new Error("That demo task is no longer available.");
  getTaskStore().set(id, {
    ...existing,
    deleted_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
}

export function restoreDemoTask(id: string): Task {
  const existing = getTaskStore().get(id);
  if (!existing) throw new Error("That demo task is no longer available.");
  const restored = {
    ...existing,
    deleted_at: null,
    updated_at: new Date().toISOString(),
  };
  getTaskStore().set(id, restored);
  return copyTask(restored);
}

export function getDemoProjects(): ProjectSummary[] {
  const tasks = getDemoTasks();
  return [
    {
      id: DEMO_PROJECT_IDS.velora,
      user_id: DEMO_USER_ID,
      name: "Velora production demo",
      description: "Ship a calm, reliable personal AI workspace.",
      status: "active",
      color: "#416b58",
      icon: "sparkles",
      start_date: dateAt(-14),
      target_date: dateAt(2),
      completed_at: null,
      deleted_at: null,
      created_at: createdAt(14),
      updated_at: createdAt(0),
      taskCount: tasks.filter((task) => task.project_id === DEMO_PROJECT_IDS.velora).length,
      completedTaskCount: tasks.filter(
        (task) =>
          task.project_id === DEMO_PROJECT_IDS.velora &&
          task.status === "completed",
      ).length,
    },
    {
      id: DEMO_PROJECT_IDS.semester,
      user_id: DEMO_USER_ID,
      name: "Semester priorities",
      description: "Assignments, presentations, and internship preparation.",
      status: "active",
      color: "#6b6652",
      icon: "book-open",
      start_date: dateAt(-30),
      target_date: dateAt(28),
      completed_at: null,
      deleted_at: null,
      created_at: createdAt(30),
      updated_at: createdAt(1),
      taskCount: tasks.filter((task) => task.project_id === DEMO_PROJECT_IDS.semester).length,
      completedTaskCount: tasks.filter(
        (task) =>
          task.project_id === DEMO_PROJECT_IDS.semester &&
          task.status === "completed",
      ).length,
    },
  ];
}

export function getDemoProjectDetail(id: string): ProjectDetail | null {
  const project = getDemoProjects().find((item) => item.id === id);
  if (!project) return null;

  return {
    project,
    tasks: getDemoTasks().filter((task) => task.project_id === id),
  };
}

export function getDemoCalendarData(range: CalendarRange): CalendarData {
  const events = [
    {
      id: demoId(3, 1),
      user_id: DEMO_USER_ID,
      calendar_connection_id: null,
      external_event_id: null,
      title: "Velora production review",
      description: "Final product and reliability review.",
      location: "Google Meet",
      starts_at: timeAt(0, 15),
      ends_at: timeAt(0, 15, 45),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      is_all_day: false,
      is_busy: true,
      recurrence_rule: null,
      status: "confirmed" as const,
      deleted_at: null,
      created_at: createdAt(3),
      updated_at: createdAt(1),
    },
    {
      id: demoId(3, 2),
      user_id: DEMO_USER_ID,
      calendar_connection_id: null,
      external_event_id: null,
      title: "Deep work block",
      description: "Finish the Java assignment without notifications.",
      location: null,
      starts_at: timeAt(1, 10),
      ends_at: timeAt(1, 11, 30),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      is_all_day: false,
      is_busy: true,
      recurrence_rule: null,
      status: "confirmed" as const,
      deleted_at: null,
      created_at: createdAt(2),
      updated_at: createdAt(1),
    },
  ].filter(
    (event) => event.starts_at < range.endsAt && event.ends_at > range.startsAt,
  );

  return {
    events,
    dueTasks: getDemoTasks().filter(
      (task) =>
        task.due_at !== null &&
        task.due_at >= range.startsAt &&
        task.due_at < range.endsAt,
    ),
  };
}

export function getDemoFocusData(): FocusData {
  return {
    activeSession: null,
    pausedSession: null,
    history: [
      {
        id: demoId(4, 1),
        user_id: DEMO_USER_ID,
        task_id: demoId(1, 5),
        intention: "Verify the production build",
        planned_minutes: 30,
        completed_minutes: 28,
        status: "completed",
        started_at: timeAt(0, 9),
        ended_at: timeAt(0, 9, 28),
        deleted_at: null,
        created_at: timeAt(0, 9),
        updated_at: timeAt(0, 9, 28),
      },
      {
        id: demoId(4, 2),
        user_id: DEMO_USER_ID,
        task_id: demoId(1, 1),
        intention: "Polish the command center",
        planned_minutes: 45,
        completed_minutes: 45,
        status: "completed",
        started_at: timeAt(-1, 14),
        ended_at: timeAt(-1, 14, 45),
        deleted_at: null,
        created_at: timeAt(-1, 14),
        updated_at: timeAt(-1, 14, 45),
      },
    ],
    stats: {
      completedSessionsThisWeek: 4,
      focusMinutesThisWeek: 168,
      focusMinutesToday: 28,
    },
  };
}

export function getDemoHabitData(today = dateAt(0)): HabitData {
  const habits = [
    {
      id: demoId(5, 1),
      user_id: DEMO_USER_ID,
      name: "Morning planning",
      description: "Choose the three outcomes that matter today.",
      frequency: "daily" as const,
      schedule: { days: [1, 2, 3, 4, 5] },
      target_count: 1,
      color: "#416b58",
      started_on: dateAt(-21),
      deleted_at: null,
      created_at: createdAt(21),
      updated_at: createdAt(1),
    },
    {
      id: demoId(5, 2),
      user_id: DEMO_USER_ID,
      name: "Read for 20 minutes",
      description: "A small daily learning block.",
      frequency: "daily" as const,
      schedule: {},
      target_count: 1,
      color: "#716a52",
      started_on: dateAt(-12),
      deleted_at: null,
      created_at: createdAt(12),
      updated_at: createdAt(2),
    },
    {
      id: demoId(5, 3),
      user_id: DEMO_USER_ID,
      name: "Evening walk",
      description: "Reset before the final study block.",
      frequency: "daily" as const,
      schedule: {},
      target_count: 1,
      color: "#58707a",
      started_on: dateAt(-8),
      deleted_at: null,
      created_at: createdAt(8),
      updated_at: createdAt(2),
    },
  ];
  const checkins = habits.slice(0, 2).map((habit, index) => ({
    id: demoId(6, index + 1),
    user_id: DEMO_USER_ID,
    habit_id: habit.id,
    checkin_date: today,
    count: 1,
    note: null,
    deleted_at: null,
    created_at: timeAt(0, 8 + index),
    updated_at: timeAt(0, 8 + index),
  }));

  return {
    habits,
    checkins,
    today,
    stats: { habitCount: habits.length, completedToday: 2, checkinsThisWeek: 11 },
  };
}

export function getDemoKnowledgeData(query = ""): KnowledgeData {
  const notes = [
    {
      id: demoId(7, 1),
      user_id: DEMO_USER_ID,
      project_id: DEMO_PROJECT_IDS.velora,
      title: "Velora demo narrative",
      content: "Velora should explain what matters, show its sources, and keep every action under user control.",
      is_pinned: true,
      metadata: { demo: true },
      deleted_at: null,
      created_at: createdAt(5),
      updated_at: createdAt(1),
    },
    {
      id: demoId(7, 2),
      user_id: DEMO_USER_ID,
      project_id: null,
      title: "Presentation checklist",
      content: "Lead with the Today view, demonstrate Gmail context, then show an approval-required action.",
      is_pinned: false,
      metadata: { demo: true },
      deleted_at: null,
      created_at: createdAt(3),
      updated_at: createdAt(2),
    },
  ].filter((note) =>
    `${note.title} ${note.content}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return { notes, summary: { noteCount: notes.length, latestNote: notes[0] ?? null } };
}

export function getDemoMemoryData(query = ""): MemoryData {
  const memories = [
    {
      id: demoId(8, 1),
      user_id: DEMO_USER_ID,
      summary: "Prefers a calm morning plan",
      details: "Keep the first plan concise and avoid overwhelming lists.",
      importance: 5,
      origin: "user" as const,
      occurred_at: dateAt(-10),
      source_reference: null,
      metadata: { demo: true },
      deleted_at: null,
      created_at: createdAt(10),
      updated_at: createdAt(2),
    },
    {
      id: demoId(8, 2),
      user_id: DEMO_USER_ID,
      summary: "Best focus window is early afternoon",
      details: "Longer technical work is usually easier between 2 PM and 4 PM.",
      importance: 4,
      origin: "user" as const,
      occurred_at: dateAt(-7),
      source_reference: null,
      metadata: { demo: true },
      deleted_at: null,
      created_at: createdAt(7),
      updated_at: createdAt(3),
    },
  ].filter((memory) =>
    `${memory.summary} ${memory.details}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return {
    memories,
    summary: { memoryCount: memories.length, latestMemory: memories[0] ?? null },
  };
}

export function getDemoFinanceData(): FinanceData {
  const transactions = [
    {
      id: demoId(9, 1),
      user_id: DEMO_USER_ID,
      record_type: "expense" as const,
      amount: 899,
      currency: "INR",
      category: "Software",
      note: "Design tools",
      occurred_at: timeAt(-1, 12),
      metadata: { demo: true },
      deleted_at: null,
      created_at: createdAt(1),
      updated_at: createdAt(1),
    },
    {
      id: demoId(9, 2),
      user_id: DEMO_USER_ID,
      record_type: "expense" as const,
      amount: 420,
      currency: "INR",
      category: "Food",
      note: "Lunch",
      occurred_at: timeAt(-2, 13),
      metadata: { demo: true },
      deleted_at: null,
      created_at: createdAt(2),
      updated_at: createdAt(2),
    },
    {
      id: demoId(9, 3),
      user_id: DEMO_USER_ID,
      record_type: "income" as const,
      amount: 6500,
      currency: "INR",
      category: "Freelance",
      note: "Prototype review",
      occurred_at: timeAt(-5, 10),
      metadata: { demo: true },
      deleted_at: null,
      created_at: createdAt(5),
      updated_at: createdAt(5),
    },
  ];

  return {
    transactions,
    totals: [{ currency: "INR", income: 6500, expenses: 1319, net: 5181 }],
  };
}

export function getDemoHealthData(): HealthData {
  const records = [
    {
      id: demoId(10, 1),
      user_id: DEMO_USER_ID,
      record_type: "sleep",
      value: 7.4,
      unit: "hours",
      note: "Restful night",
      source: "manual",
      recorded_at: timeAt(0, 7),
      metadata: { demo: true },
      deleted_at: null,
      created_at: timeAt(0, 7),
      updated_at: timeAt(0, 7),
    },
    {
      id: demoId(10, 2),
      user_id: DEMO_USER_ID,
      record_type: "steps",
      value: 6840,
      unit: "steps",
      note: null,
      source: "manual",
      recorded_at: timeAt(-1, 21),
      metadata: { demo: true },
      deleted_at: null,
      created_at: timeAt(-1, 21),
      updated_at: timeAt(-1, 21),
    },
  ];

  return {
    records,
    summary: { recordCount: records.length, latestRecord: records[0] },
  };
}

export function getDemoSubscriptionsData(): SubscriptionsData {
  const subscriptions = [
    {
      id: demoId(11, 1),
      user_id: DEMO_USER_ID,
      service: "Spotify",
      plan: "Individual",
      price: 119,
      currency: "INR",
      billing_frequency: "monthly" as const,
      next_billing_date: dateAt(7),
      start_date: dateAt(-120),
      status: "active" as const,
      category: "Entertainment",
      notes: "Demo subscription",
      source: "manual" as const,
      source_connection_id: null,
      deleted_at: null,
      created_at: createdAt(120),
      updated_at: createdAt(5),
    },
    {
      id: demoId(11, 2),
      user_id: DEMO_USER_ID,
      service: "Figma",
      plan: "Professional",
      price: 1200,
      currency: "INR",
      billing_frequency: "monthly" as const,
      next_billing_date: dateAt(12),
      start_date: dateAt(-60),
      status: "active" as const,
      category: "Productivity",
      notes: "Demo subscription",
      source: "manual" as const,
      source_connection_id: null,
      deleted_at: null,
      created_at: createdAt(60),
      updated_at: createdAt(8),
    },
  ];

  return {
    subscriptions,
    upcomingRenewals: subscriptions,
    priceChanges: [],
    totals: [{ currency: "INR", monthlyTotal: 1319, annualEstimate: 15828 }],
  };
}
