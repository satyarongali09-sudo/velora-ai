"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  Circle,
  Clock3,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type {
  CreateTaskInput,
  UpdateTaskInput,
} from "@/features/tasks/schemas";
import type { Task, TaskPriority, TaskStatus } from "@/features/tasks/types";
import {
  getTasksQueryKey,
  useTasksQuery,
} from "@/features/tasks/hooks/use-tasks-query";
import {
  completeTaskAction,
  createTaskAction,
  deleteTaskAction,
  restoreTaskAction,
  updateTaskAction,
} from "@/server/actions/task-actions";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/use-app-store";

const priorityOptions: TaskPriority[] = ["low", "medium", "high", "critical"];

const statusOptions: TaskStatus[] = [
  "inbox",
  "planned",
  "in_progress",
  "completed",
  "cancelled",
];

type TasksSurfaceProps = {
  initialTasks: Task[];
  initialError?: string;
  userId: string;
};

type CreateMutationInput = {
  optimisticId: string;
  task: CreateTaskInput;
};

type RecentlyCompletedTask = {
  id: string;
  previousStatus: TaskStatus;
  title: string;
};

function taskStatusLabel(status: TaskStatus) {
  return status.replace("_", " ");
}

function taskPriorityClass(priority: TaskPriority) {
  return {
    low: "bg-slate-100 text-slate-600",
    medium: "bg-sky-50 text-sky-700",
    high: "bg-amber-50 text-amber-700",
    critical: "bg-rose-50 text-rose-700",
  }[priority];
}

function isDone(task: Task) {
  return task.status === "completed" || task.status === "cancelled";
}

function createOptimisticTask(
  optimisticId: string,
  input: CreateTaskInput,
): Task {
  const now = new Date().toISOString();

  return {
    id: optimisticId,
    user_id: "",
    project_id: null,
    parent_task_id: null,
    title: input.title,
    description: input.description?.trim() || null,
    status: input.status,
    priority: input.priority,
    due_at: input.dueAt ?? null,
    scheduled_start_at: null,
    scheduled_end_at: null,
    estimated_minutes: input.estimatedMinutes ?? null,
    completed_at: input.status === "completed" ? now : null,
    sort_order: 0,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

function applyTaskUpdate(task: Task, input: UpdateTaskInput): Task {
  const status = input.status ?? task.status;

  return {
    ...task,
    title: input.title ?? task.title,
    description:
      input.description === undefined
        ? task.description
        : input.description?.trim() || null,
    priority: input.priority ?? task.priority,
    status,
    due_at: input.dueAt === undefined ? task.due_at : input.dueAt,
    estimated_minutes:
      input.estimatedMinutes === undefined
        ? task.estimated_minutes
        : input.estimatedMinutes,
    completed_at:
      input.status === undefined
        ? task.completed_at
        : status === "completed"
          ? new Date().toISOString()
          : null,
    updated_at: new Date().toISOString(),
  };
}

export function TasksSurface({
  initialTasks,
  initialError,
  userId,
}: TasksSurfaceProps) {
  const queryClient = useQueryClient();
  const taskQueryKey = getTasksQueryKey(userId);
  const taskComposerRequestId = useAppStore(
    (state) => state.taskComposerRequestId,
  );
  const clearTaskComposerRequest = useAppStore(
    (state) => state.clearTaskComposerRequest,
  );
  const [composerOpen, setComposerOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(
    initialError ?? null,
  );
  const [recentlyCompletedTask, setRecentlyCompletedTask] =
    useState<RecentlyCompletedTask | null>(null);
  const [recentlyDeletedTask, setRecentlyDeletedTask] = useState<Task | null>(
    null,
  );

  const tasksQuery = useTasksQuery({
    userId,
    initialTasks,
    initialError,
  });

  const createTask = useMutation({
    mutationFn: ({ task }: CreateMutationInput) => createTaskAction(task),
    onMutate: async ({ optimisticId, task }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: taskQueryKey });
      const previous = queryClient.getQueryData<Task[]>(taskQueryKey) ?? [];

      queryClient.setQueryData<Task[]>(taskQueryKey, [
        createOptimisticTask(optimisticId, task),
        ...previous,
      ]);

      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(taskQueryKey, context?.previous ?? []);
      setActionError(error.message);
    },
    onSuccess: (task, { optimisticId }) => {
      queryClient.setQueryData<Task[]>(taskQueryKey, (current = []) =>
        current.map((item) => (item.id === optimisticId ? task : item)),
      );
      setComposerOpen(false);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: taskQueryKey }),
  });

  const updateTask = useMutation({
    mutationFn: updateTaskAction,
    onMutate: async (input) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: taskQueryKey });
      const previous = queryClient.getQueryData<Task[]>(taskQueryKey) ?? [];

      queryClient.setQueryData<Task[]>(taskQueryKey, (current = []) =>
        current.map((task) =>
          task.id === input.id ? applyTaskUpdate(task, input) : task,
        ),
      );

      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(taskQueryKey, context?.previous ?? []);
      setActionError(error.message);
    },
    onSuccess: (task, input) => {
      queryClient.setQueryData<Task[]>(taskQueryKey, (current = []) =>
        current.map((item) => (item.id === task.id ? task : item)),
      );

      if (recentlyCompletedTask?.id === input.id) {
        setRecentlyCompletedTask(null);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: taskQueryKey }),
  });

  const completeTask = useMutation({
    mutationFn: completeTaskAction,
    onMutate: async ({ id }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: taskQueryKey });
      const previous = queryClient.getQueryData<Task[]>(taskQueryKey) ?? [];

      queryClient.setQueryData<Task[]>(taskQueryKey, (current = []) =>
        current.map((task) =>
          task.id === id
            ? applyTaskUpdate(task, { id, status: "completed" })
            : task,
        ),
      );

      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(taskQueryKey, context?.previous ?? []);
      setActionError(error.message);
    },
    onSuccess: (task, { id }, context) => {
      queryClient.setQueryData<Task[]>(taskQueryKey, (current = []) =>
        current.map((item) => (item.id === task.id ? task : item)),
      );

      const completedTask = context?.previous.find((item) => item.id === id);

      if (completedTask) {
        setRecentlyCompletedTask({
          id: task.id,
          previousStatus: completedTask.status,
          title: task.title,
        });
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: taskQueryKey }),
  });

  const restoreTask = useMutation({
    mutationFn: restoreTaskAction,
    onMutate: () => {
      setActionError(null);
    },
    onError: (error) => {
      setActionError(error.message);
    },
    onSuccess: (task) => {
      queryClient.setQueryData<Task[]>(taskQueryKey, (current = []) => [
        task,
        ...current.filter((item) => item.id !== task.id),
      ]);
      setRecentlyDeletedTask(null);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: taskQueryKey }),
  });

  const deleteTask = useMutation({
    mutationFn: deleteTaskAction,
    onMutate: async ({ id }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: taskQueryKey });
      const previous = queryClient.getQueryData<Task[]>(taskQueryKey) ?? [];

      queryClient.setQueryData<Task[]>(taskQueryKey, (current = []) =>
        current.filter((task) => task.id !== id),
      );

      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(taskQueryKey, context?.previous ?? []);
      setActionError(error.message);
    },
    onSuccess: (_data, { id }, context) => {
      setRecentlyDeletedTask(
        context?.previous.find((task) => task.id === id) ?? null,
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: taskQueryKey }),
  });

  const tasks = tasksQuery.data ?? [];
  const activeTasks = tasks.filter((task) => !isDone(task));
  const completedTasks = tasks.filter((task) => task.status === "completed");
  const explicitlyPlanned = activeTasks.filter(
    (task) => task.status === "planned" || task.status === "in_progress",
  );
  const todayTasks = explicitlyPlanned.length
    ? explicitlyPlanned
    : activeTasks.slice(0, 1);
  const todayTaskIds = new Set(todayTasks.map((task) => task.id));
  const upcomingTasks = activeTasks.filter(
    (task) => !todayTaskIds.has(task.id),
  );
  const visibleError =
    actionError ?? (tasksQuery.error as Error | null)?.message;

  useEffect(() => {
    if (!taskComposerRequestId) {
      return;
    }

    setComposerOpen(true);
    document.getElementById("tasks")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    clearTaskComposerRequest();
  }, [clearTaskComposerRequest, taskComposerRequestId]);

  function retryLoadingTasks() {
    setActionError(null);
    void tasksQuery.refetch();
  }

  return (
    <motion.div
      id="tasks"
      className="scroll-mt-24 space-y-6"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex flex-col gap-5 pt-3 sm:flex-row sm:items-end sm:justify-between sm:pt-6">
        <div>
          <p className="text-sm font-medium text-primary">Tasks</p>
          <h1 className="mt-2 text-3xl font-semibold text-foreground sm:text-4xl">
            Make room for what matters.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
            A simple view of today, what comes next, and what you have finished.
          </p>
        </div>
        <Button
          type="button"
          className="shrink-0 gap-2"
          onClick={() => setComposerOpen(true)}
        >
          <Plus aria-hidden="true" className="size-4" />
          New task
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {composerOpen ? (
          <TaskComposer
            key="composer"
            pending={createTask.isPending}
            onCancel={() => setComposerOpen(false)}
            onSubmit={(task) => {
              createTask.mutate({
                optimisticId: `optimistic-${crypto.randomUUID()}`,
                task,
              });
            }}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {recentlyCompletedTask ? (
          <TaskRecoveryNotice
            key={`completed-${recentlyCompletedTask.id}`}
            message={`${recentlyCompletedTask.title} completed.`}
            actionLabel="Undo"
            pending={updateTask.isPending}
            onAction={() =>
              updateTask.mutate({
                id: recentlyCompletedTask.id,
                status: recentlyCompletedTask.previousStatus,
              })
            }
          />
        ) : null}
        {recentlyDeletedTask ? (
          <TaskRecoveryNotice
            key={`deleted-${recentlyDeletedTask.id}`}
            message={`${recentlyDeletedTask.title} moved to trash.`}
            actionLabel="Restore"
            pending={restoreTask.isPending}
            onAction={() => restoreTask.mutate({ id: recentlyDeletedTask.id })}
          />
        ) : null}
      </AnimatePresence>

      {visibleError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertTriangle aria-hidden="true" className="size-4" />
            {visibleError}
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={retryLoadingTasks}
          >
            Try again
          </Button>
        </div>
      ) : null}

      {tasksQuery.isLoading ? <TasksSkeleton /> : null}

      {!tasksQuery.isLoading ? (
        <>
          <TaskListSection
            title="Today"
            description="Planned and in-progress"
            tasks={todayTasks}
            pending={
              createTask.isPending ||
              updateTask.isPending ||
              completeTask.isPending ||
              deleteTask.isPending ||
              restoreTask.isPending
            }
            emptyMessage="Nothing planned for today."
            onCreate={() => setComposerOpen(true)}
            onComplete={(id) => completeTask.mutate({ id })}
            onUpdate={(input) => updateTask.mutate(input)}
            onDelete={(id) => deleteTask.mutate({ id })}
          />
          <TaskListSection
            title="Upcoming"
            description="Ready when you are"
            tasks={upcomingTasks}
            pending={
              createTask.isPending ||
              updateTask.isPending ||
              completeTask.isPending ||
              deleteTask.isPending ||
              restoreTask.isPending
            }
            emptyMessage="No upcoming tasks."
            onCreate={() => setComposerOpen(true)}
            onComplete={(id) => completeTask.mutate({ id })}
            onUpdate={(input) => updateTask.mutate(input)}
            onDelete={(id) => deleteTask.mutate({ id })}
          />
          <section
            className="surface-panel p-5 sm:p-6"
            aria-labelledby="completed-tasks-heading"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2
                  id="completed-tasks-heading"
                  className="text-lg font-semibold"
                >
                  Completed
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {completedTasks.length} finished
                </p>
              </div>
            </div>
            {completedTasks.length ? (
              <ul className="mt-4 divide-y divide-border">
                {completedTasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex min-h-14 items-center gap-3 py-3"
                  >
                    <Check
                      aria-hidden="true"
                      className="size-4 shrink-0 text-primary"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground line-through">
                      {task.title}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={updateTask.isPending}
                      onClick={() =>
                        updateTask.mutate({ id: task.id, status: "planned" })
                      }
                    >
                      Undo
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                Completed tasks will appear here.
              </p>
            )}
          </section>
        </>
      ) : null}
    </motion.div>
  );
}

function TaskListSection({
  title,
  description,
  tasks,
  pending,
  emptyMessage,
  onCreate,
  onComplete,
  onUpdate,
  onDelete,
}: {
  title: string;
  description: string;
  tasks: Task[];
  pending: boolean;
  emptyMessage: string;
  onCreate: () => void;
  onComplete: (id: string) => void;
  onUpdate: (input: UpdateTaskInput) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <section
      className="surface-panel p-5 sm:p-6"
      aria-labelledby={`task-section-${title.toLowerCase()}`}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2
            id={`task-section-${title.toLowerCase()}`}
            className="text-lg font-semibold"
          >
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        <span className="text-xs font-medium text-muted-foreground">
          {tasks.length}
        </span>
      </div>
      {tasks.length ? (
        <motion.ul layout className="mt-4 divide-y divide-border">
          <AnimatePresence initial={false}>
            {tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                pending={pending}
                onComplete={onComplete}
                onUpdate={onUpdate}
                onDelete={onDelete}
              />
            ))}
          </AnimatePresence>
        </motion.ul>
      ) : (
        <div className="mt-4 rounded-lg border border-dashed border-border px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2"
            onClick={onCreate}
          >
            Add task
          </Button>
        </div>
      )}
    </section>
  );
}

function TaskRecoveryNotice({
  message,
  actionLabel,
  pending,
  onAction,
}: {
  message: string;
  actionLabel: string;
  pending: boolean;
  onAction: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/55 px-4 py-3 text-sm"
    >
      <span className="font-medium text-foreground">{message}</span>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        className=""
        onClick={onAction}
      >
        {pending ? "Working..." : actionLabel}
      </Button>
    </motion.div>
  );
}

function TaskComposer({
  pending,
  onCancel,
  onSubmit,
}: {
  pending: boolean;
  onCancel: () => void;
  onSubmit: (task: CreateTaskInput) => void;
}) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    onSubmit({
      title,
      priority,
      status: "inbox",
    });
  }

  return (
    <motion.form
      initial={{ opacity: 0, height: 0, y: -8 }}
      animate={{ opacity: 1, height: "auto", y: 0 }}
      exit={{ opacity: 0, height: 0, y: -8 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={handleSubmit}
      className="overflow-hidden rounded-lg border border-border bg-card p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Task title</span>
          <input
            autoFocus
            required
            maxLength={240}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="What needs your attention?"
            className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="sr-only" htmlFor="task-priority">
          Priority
        </label>
        <select
          id="task-priority"
          value={priority}
          onChange={(event) => setPriority(event.target.value as TaskPriority)}
          className="h-11 rounded-lg border border-input bg-background px-3 text-sm font-medium capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {priorityOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <Button
          type="submit"
          disabled={pending || !title.trim()}
          className="h-11 px-5"
        >
          {pending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            "Add task"
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11"
          onClick={onCancel}
          aria-label="Close task form"
        >
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </motion.form>
  );
}

function TaskRow({
  task,
  pending,
  onComplete,
  onUpdate,
  onDelete,
}: {
  task: Task;
  pending: boolean;
  onComplete: (id: string) => void;
  onUpdate: (input: UpdateTaskInput) => void;
  onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [status, setStatus] = useState<TaskStatus>(task.status);

  useEffect(() => {
    if (!editing) {
      setTitle(task.title);
      setPriority(task.priority);
      setStatus(task.status);
    }
  }, [editing, task.priority, task.status, task.title]);

  function cancelEditing() {
    setTitle(task.title);
    setPriority(task.priority);
    setStatus(task.status);
    setEditing(false);
  }

  function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onUpdate({ id: task.id, title, priority, status });
    setEditing(false);
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -14 }}
      className="py-3 transition-colors"
    >
      {editing ? (
        <form onSubmit={saveTask} className="space-y-3 p-1">
          <label className="sr-only" htmlFor={`task-title-${task.id}`}>
            Task title
          </label>
          <input
            id={`task-title-${task.id}`}
            required
            maxLength={240}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor={`task-priority-${task.id}`}>
              Priority
            </label>
            <select
              id={`task-priority-${task.id}`}
              value={priority}
              onChange={(event) =>
                setPriority(event.target.value as TaskPriority)
              }
              className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {priorityOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor={`task-status-${task.id}`}>
              Status
            </label>
            <select
              id={`task-status-${task.id}`}
              value={status}
              onChange={(event) => setStatus(event.target.value as TaskStatus)}
              className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {statusOptions.map((option) => (
                <option key={option} value={option}>
                  {taskStatusLabel(option)}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm" disabled={pending} className="">
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              className=""
              onClick={cancelEditing}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => onComplete(task.id)}
            aria-label={`Complete ${task.title}`}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <Circle aria-hidden="true" className="size-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {task.title}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <span
                className={cn(
                  "rounded-md px-2 py-1 text-[11px] font-medium capitalize",
                  taskPriorityClass(task.priority),
                )}
              >
                {task.priority}
              </span>
              <span className="rounded-md bg-secondary px-2 py-1 text-[11px] font-medium capitalize text-muted-foreground">
                {taskStatusLabel(task.status)}
              </span>
              {task.estimated_minutes ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-[11px] font-medium text-muted-foreground">
                  <Clock3 aria-hidden="true" className="size-3" />
                  {task.estimated_minutes} min
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending}
              className="size-9"
              onClick={() => setEditing(true)}
              aria-label={`Edit ${task.title}`}
            >
              <Pencil aria-hidden="true" className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending}
              className="size-9 text-destructive hover:text-destructive"
              onClick={() => onDelete(task.id)}
              aria-label={`Delete ${task.title}`}
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </motion.li>
  );
}

function TasksSkeleton() {
  return (
    <div className="mt-7 space-y-2" aria-label="Loading tasks" role="status">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="velora-skeleton h-[74px] rounded-lg"
        />
      ))}
      <span className="sr-only">Loading tasks</span>
    </div>
  );
}
