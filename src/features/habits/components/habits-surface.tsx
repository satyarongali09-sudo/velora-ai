"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  History,
  LoaderCircle,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { DashboardCard } from "@/features/dashboard/components/dashboard-card";
import {
  getHabitsQueryKey,
  useHabitsQuery,
} from "@/features/habits/hooks/use-habits-query";
import type {
  CreateHabitInput,
  UpdateHabitInput,
} from "@/features/habits/schemas";
import type {
  Habit,
  HabitCheckin,
  HabitData,
  HabitFrequency,
} from "@/features/habits/types";
import {
  checkInHabitAction,
  createHabitAction,
  deleteHabitAction,
  restoreHabitAction,
  undoHabitCheckinAction,
  updateHabitAction,
} from "@/server/actions/habit-actions";

const frequencyOptions: HabitFrequency[] = ["daily", "weekly", "custom"];

function localDateKey() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function frequencyLabel(frequency: HabitFrequency) {
  return frequency.charAt(0).toUpperCase() + frequency.slice(1);
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  const today = localDateKey();

  if (value === today) return "Today";

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
  }).format(date);
}

function getTodayCheckin(data: HabitData, habitId: string) {
  return (
    data.checkins.find(
      (checkin) =>
        checkin.habit_id === habitId && checkin.checkin_date === data.today,
    ) ?? null
  );
}

function deriveStats(habits: Habit[], checkins: HabitCheckin[], today: string) {
  const todayCounts = new Map(
    checkins
      .filter((checkin) => checkin.checkin_date === today)
      .map((checkin) => [checkin.habit_id, checkin.count]),
  );

  return {
    habitCount: habits.length,
    completedToday: habits.filter(
      (habit) => (todayCounts.get(habit.id) ?? 0) >= habit.target_count,
    ).length,
    checkinsThisWeek: checkins.reduce(
      (total, checkin) => total + checkin.count,
      0,
    ),
  };
}

function updateData(
  data: HabitData | undefined,
  habits: Habit[],
  checkins: HabitCheckin[],
) {
  if (!data) return data;

  return {
    ...data,
    habits,
    checkins,
    stats: deriveStats(habits, checkins, data.today),
  };
}

function createOptimisticHabit(
  id: string,
  input: CreateHabitInput,
  today: string,
): Habit {
  const now = new Date().toISOString();

  return {
    id,
    user_id: "",
    name: input.name,
    description: input.description?.trim() || null,
    frequency: input.frequency,
    target_count: input.targetCount,
    schedule: {},
    color: null,
    started_on: today,
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

function applyHabitUpdate(habit: Habit, input: UpdateHabitInput): Habit {
  return {
    ...habit,
    name: input.name ?? habit.name,
    description:
      input.description === undefined
        ? habit.description
        : input.description?.trim() || null,
    frequency: input.frequency ?? habit.frequency,
    target_count: input.targetCount ?? habit.target_count,
    updated_at: new Date().toISOString(),
  };
}

type HabitsSurfaceProps = {
  userId: string;
};

export function HabitsSurface({ userId }: HabitsSurfaceProps) {
  const queryClient = useQueryClient();
  const [today, setToday] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [recentlyDeletedHabit, setRecentlyDeletedHabit] =
    useState<Habit | null>(null);
  const habitsQuery = useHabitsQuery(userId, today);
  const data = habitsQuery.data;
  const habitQueryKey = getHabitsQueryKey(userId, today ?? "pending");

  useEffect(() => {
    setToday(localDateKey());
  }, []);

  function setHabitData(
    updater: (current: HabitData | undefined) => HabitData | undefined,
  ) {
    queryClient.setQueryData<HabitData>(habitQueryKey, updater);
  }

  function invalidateHabits() {
    void queryClient.invalidateQueries({ queryKey: habitQueryKey });
  }

  const createHabit = useMutation({
    mutationFn: ({ habit }: { habit: CreateHabitInput }) =>
      createHabitAction(habit),
    onMutate: async ({ habit }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: habitQueryKey });
      const previous = queryClient.getQueryData<HabitData>(habitQueryKey);

      if (today) {
        const optimisticHabit = createOptimisticHabit(
          `optimistic-${crypto.randomUUID()}`,
          habit,
          today,
        );
        setHabitData((current) =>
          updateData(
            current,
            [optimisticHabit, ...(current?.habits ?? [])],
            current?.checkins ?? [],
          ),
        );
      }

      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(habitQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (habit) => {
      setHabitData((current) =>
        updateData(
          current,
          [
            habit,
            ...(current?.habits ?? []).filter(
              (item) => !item.id.startsWith("optimistic-"),
            ),
          ],
          current?.checkins ?? [],
        ),
      );
      setComposerOpen(false);
    },
    onSettled: invalidateHabits,
  });

  const updateHabit = useMutation({
    mutationFn: updateHabitAction,
    onMutate: async (input) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: habitQueryKey });
      const previous = queryClient.getQueryData<HabitData>(habitQueryKey);
      setHabitData((current) =>
        updateData(
          current,
          (current?.habits ?? []).map((habit) =>
            habit.id === input.id ? applyHabitUpdate(habit, input) : habit,
          ),
          current?.checkins ?? [],
        ),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(habitQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (habit) => {
      setHabitData((current) =>
        updateData(
          current,
          (current?.habits ?? []).map((item) =>
            item.id === habit.id ? habit : item,
          ),
          current?.checkins ?? [],
        ),
      );
    },
    onSettled: invalidateHabits,
  });

  const deleteHabit = useMutation({
    mutationFn: deleteHabitAction,
    onMutate: async ({ id }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: habitQueryKey });
      const previous = queryClient.getQueryData<HabitData>(habitQueryKey);
      setHabitData((current) =>
        updateData(
          current,
          (current?.habits ?? []).filter((habit) => habit.id !== id),
          (current?.checkins ?? []).filter(
            (checkin) => checkin.habit_id !== id,
          ),
        ),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(habitQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (_result, { id }, context) => {
      setRecentlyDeletedHabit(
        context?.previous?.habits.find((habit) => habit.id === id) ?? null,
      );
    },
    onSettled: invalidateHabits,
  });

  const restoreHabit = useMutation({
    mutationFn: restoreHabitAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (habit) => {
      setHabitData((current) =>
        updateData(
          current,
          [
            habit,
            ...(current?.habits ?? []).filter((item) => item.id !== habit.id),
          ],
          current?.checkins ?? [],
        ),
      );
      setRecentlyDeletedHabit(null);
    },
    onSettled: invalidateHabits,
  });

  const checkInHabit = useMutation({
    mutationFn: checkInHabitAction,
    onMutate: async (input) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: habitQueryKey });
      const previous = queryClient.getQueryData<HabitData>(habitQueryKey);
      const currentHabit = previous?.habits.find(
        (habit) => habit.id === input.habitId,
      );

      if (previous && currentHabit) {
        const existing = getTodayCheckin(previous, currentHabit.id);
        const now = new Date().toISOString();
        const optimisticCheckin: HabitCheckin = existing
          ? { ...existing, count: existing.count + 1, updated_at: now }
          : {
              id: `optimistic-${crypto.randomUUID()}`,
              user_id: "",
              habit_id: currentHabit.id,
              checkin_date: input.date,
              count: 1,
              note: null,
              created_at: now,
              updated_at: now,
              deleted_at: null,
            };

        setHabitData((current) =>
          updateData(
            current,
            current?.habits ?? [],
            existing
              ? (current?.checkins ?? []).map((checkin) =>
                  checkin.id === existing.id ? optimisticCheckin : checkin,
                )
              : [optimisticCheckin, ...(current?.checkins ?? [])],
          ),
        );
      }

      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(habitQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (checkin) => {
      setHabitData((current) =>
        updateData(current, current?.habits ?? [], [
          checkin,
          ...(current?.checkins ?? []).filter(
            (item) =>
              !(
                item.habit_id === checkin.habit_id &&
                item.checkin_date === checkin.checkin_date
              ),
          ),
        ]),
      );
    },
    onSettled: invalidateHabits,
  });

  const undoCheckin = useMutation({
    mutationFn: undoHabitCheckinAction,
    onMutate: async (input) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: habitQueryKey });
      const previous = queryClient.getQueryData<HabitData>(habitQueryKey);
      const existing = previous
        ? getTodayCheckin(previous, input.habitId)
        : null;

      if (existing) {
        const checkins =
          existing.count === 1
            ? (previous?.checkins ?? []).filter(
                (checkin) => checkin.id !== existing.id,
              )
            : (previous?.checkins ?? []).map((checkin) =>
                checkin.id === existing.id
                  ? { ...checkin, count: checkin.count - 1 }
                  : checkin,
              );
        setHabitData((current) =>
          updateData(current, current?.habits ?? [], checkins),
        );
      }

      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(habitQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (checkin, input) => {
      setHabitData((current) =>
        updateData(
          current,
          current?.habits ?? [],
          checkin
            ? [
                checkin,
                ...(current?.checkins ?? []).filter(
                  (item) =>
                    !(
                      item.habit_id === input.habitId &&
                      item.checkin_date === input.date
                    ),
                ),
              ]
            : (current?.checkins ?? []).filter(
                (item) =>
                  !(
                    item.habit_id === input.habitId &&
                    item.checkin_date === input.date
                  ),
              ),
        ),
      );
    },
    onSettled: invalidateHabits,
  });

  const isMutating =
    createHabit.isPending ||
    updateHabit.isPending ||
    deleteHabit.isPending ||
    restoreHabit.isPending ||
    checkInHabit.isPending ||
    undoCheckin.isPending;
  const visibleError =
    actionError ?? (habitsQuery.error as Error | null)?.message;

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 18, filter: "blur(10px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      <DashboardCard tier="hero" className="p-6 lg:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Habits
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-foreground lg:text-4xl">
              Build a rhythm that lasts.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Check in when you make progress. Every habit and check-in stays
              private to your account.
            </p>
          </div>
          <Button
            type="button"
            className="shrink-0 gap-2 rounded-full px-5"
            onClick={() => setComposerOpen(true)}
          >
            <Plus aria-hidden="true" className="size-4" />
            New habit
          </Button>
        </div>

        <AnimatePresence initial={false}>
          {composerOpen ? (
            <HabitComposer
              key="composer"
              pending={createHabit.isPending}
              onCancel={() => setComposerOpen(false)}
              onSubmit={(habit) => createHabit.mutate({ habit })}
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {recentlyDeletedHabit ? (
            <HabitRecoveryNotice
              key={`deleted-${recentlyDeletedHabit.id}`}
              pending={restoreHabit.isPending}
              message={`${recentlyDeletedHabit.name} was archived.`}
              onRestore={() =>
                restoreHabit.mutate({ id: recentlyDeletedHabit.id })
              }
            />
          ) : null}
        </AnimatePresence>

        {visibleError ? (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            <span className="flex items-center gap-2 font-medium">
              <AlertTriangle aria-hidden="true" className="size-4" />
              {visibleError}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setActionError(null);
                void habitsQuery.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        ) : null}

        {!today || habitsQuery.isLoading ? <HabitsSkeleton /> : null}

        {today && !habitsQuery.isLoading && data ? (
          <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
            <div>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-sm font-bold text-foreground">Today</h2>
                <span className="rounded-full bg-velora-linen px-3 py-1 text-xs font-semibold text-muted-foreground">
                  {data.stats.completedToday}/{data.stats.habitCount} complete
                </span>
              </div>

              {data.habits.length ? (
                <motion.ul layout className="mt-3 grid gap-3 md:grid-cols-2">
                  <AnimatePresence initial={false}>
                    {data.habits.map((habit) => {
                      const todayCheckin = getTodayCheckin(data, habit.id);

                      return (
                        <HabitCard
                          key={habit.id}
                          habit={habit}
                          checkin={todayCheckin}
                          pending={isMutating}
                          onCheckIn={() =>
                            checkInHabit.mutate({
                              habitId: habit.id,
                              date: today,
                            })
                          }
                          onUndo={() =>
                            undoCheckin.mutate({
                              habitId: habit.id,
                              date: today,
                            })
                          }
                          onUpdate={(input) => updateHabit.mutate(input)}
                          onDelete={() => deleteHabit.mutate({ id: habit.id })}
                        />
                      );
                    })}
                  </AnimatePresence>
                </motion.ul>
              ) : (
                <EmptyHabitsState onCreate={() => setComposerOpen(true)} />
              )}
            </div>

            <HabitStatistics stats={data.stats} />
          </div>
        ) : null}
      </DashboardCard>

      {today && !habitsQuery.isLoading && data ? (
        <HabitHistory habits={data.habits} checkins={data.checkins} />
      ) : null}
    </motion.div>
  );
}

function HabitComposer({
  onCancel,
  onSubmit,
  pending,
}: {
  onCancel: () => void;
  onSubmit: (habit: CreateHabitInput) => void;
  pending: boolean;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [frequency, setFrequency] = useState<HabitFrequency>("daily");
  const [targetCount, setTargetCount] = useState(1);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({ name, description, frequency, targetCount });
  }

  return (
    <motion.form
      initial={{ opacity: 0, height: 0, y: -8 }}
      animate={{ opacity: 1, height: "auto", y: 0 }}
      exit={{ opacity: 0, height: 0, y: -8 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={submit}
      className="mt-6 overflow-hidden rounded-[28px] border border-black/[0.06] bg-velora-linen p-4"
    >
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_130px_110px_auto]">
        <label>
          <span className="sr-only">Habit name</span>
          <input
            autoFocus
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="What do you want to practice?"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-medium outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label>
          <span className="sr-only">Frequency</span>
          <select
            value={frequency}
            onChange={(event) =>
              setFrequency(event.target.value as HabitFrequency)
            }
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {frequencyOptions.map((option) => (
              <option key={option} value={option}>
                {frequencyLabel(option)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Daily target count</span>
          <input
            type="number"
            min={1}
            max={99}
            value={targetCount}
            onChange={(event) => setTargetCount(Number(event.target.value))}
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={pending || !name.trim()}
            className="h-11 rounded-full px-5"
          >
            {pending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : (
              "Add habit"
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-full"
            onClick={onCancel}
            aria-label="Close habit form"
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Habit description</span>
        <input
          maxLength={2_000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Why does this matter? (optional)"
          className="h-10 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
    </motion.form>
  );
}

function HabitCard({
  checkin,
  habit,
  onCheckIn,
  onDelete,
  onUndo,
  onUpdate,
  pending,
}: {
  checkin: HabitCheckin | null;
  habit: Habit;
  onCheckIn: () => void;
  onDelete: () => void;
  onUndo: () => void;
  onUpdate: (input: UpdateHabitInput) => void;
  pending: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(habit.name);
  const [description, setDescription] = useState(habit.description ?? "");
  const [frequency, setFrequency] = useState<HabitFrequency>(habit.frequency);
  const [targetCount, setTargetCount] = useState(habit.target_count);
  const count = checkin?.count ?? 0;
  const complete = count >= habit.target_count;
  const progress = Math.min(
    100,
    Math.round((count / habit.target_count) * 100),
  );

  useEffect(() => {
    if (!editing) {
      setName(habit.name);
      setDescription(habit.description ?? "");
      setFrequency(habit.frequency);
      setTargetCount(habit.target_count);
    }
  }, [editing, habit]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onUpdate({ id: habit.id, name, description, frequency, targetCount });
    setEditing(false);
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className="rounded-[28px] bg-velora-linen p-4 transition hover:bg-black/[0.045]"
    >
      {editing ? (
        <form onSubmit={submit} className="space-y-3">
          <label className="sr-only" htmlFor={`habit-name-${habit.id}`}>
            Habit name
          </label>
          <input
            id={`habit-name-${habit.id}`}
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="h-10 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`habit-description-${habit.id}`}>
            Habit description
          </label>
          <input
            id={`habit-description-${habit.id}`}
            maxLength={2_000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Why it matters (optional)"
            className="h-10 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="sr-only" htmlFor={`habit-frequency-${habit.id}`}>
              Frequency
            </label>
            <select
              id={`habit-frequency-${habit.id}`}
              value={frequency}
              onChange={(event) =>
                setFrequency(event.target.value as HabitFrequency)
              }
              className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {frequencyOptions.map((option) => (
                <option key={option} value={option}>
                  {frequencyLabel(option)}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor={`habit-target-${habit.id}`}>
              Target count
            </label>
            <input
              id={`habit-target-${habit.id}`}
              type="number"
              min={1}
              max={99}
              value={targetCount}
              onChange={(event) => setTargetCount(Number(event.target.value))}
              className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={pending}
              className="rounded-full"
            >
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              className="rounded-full"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-foreground">
                {habit.name}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                  {frequencyLabel(habit.frequency)}
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                  {habit.target_count} target
                </span>
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={pending}
                className="size-8 rounded-full"
                onClick={() => setEditing(true)}
                aria-label={`Edit ${habit.name}`}
              >
                <Pencil aria-hidden="true" className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={pending}
                className="size-8 rounded-full text-destructive hover:text-destructive"
                onClick={onDelete}
                aria-label={`Archive ${habit.name}`}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          </div>
          {habit.description ? (
            <p className="mt-3 line-clamp-2 text-xs leading-5 text-muted-foreground">
              {habit.description}
            </p>
          ) : null}
          <div
            className="mt-5 h-2 overflow-hidden rounded-full bg-white"
            aria-hidden="true"
          >
            <motion.div
              className="h-full rounded-full bg-black"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-muted-foreground">
              {count}/{habit.target_count} today
            </p>
            <div className="flex items-center gap-1">
              {count ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  className="rounded-full text-foreground"
                  onClick={onUndo}
                >
                  <Minus aria-hidden="true" className="mr-1 size-3.5" />
                  Undo
                </Button>
              ) : null}
              {!complete ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={pending}
                  className="rounded-full"
                  onClick={onCheckIn}
                >
                  {pending ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-3.5 animate-spin"
                    />
                  ) : (
                    <Check aria-hidden="true" className="mr-1 size-3.5" />
                  )}
                  Check in
                </Button>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-bold text-foreground">
                  <CheckCircle2 aria-hidden="true" className="size-3.5" />
                  Complete
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </motion.li>
  );
}

function HabitStatistics({ stats }: { stats: HabitData["stats"] }) {
  const items = [
    { label: "Today", value: `${stats.completedToday}/${stats.habitCount}` },
    { label: "This week", value: String(stats.checkinsThisWeek) },
    { label: "Active habits", value: String(stats.habitCount) },
  ];

  return (
    <aside className="rounded-[30px] bg-velora-linen p-5 lg:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        Momentum
      </p>
      <div className="mt-5 space-y-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="border-b border-black/[0.06] pb-4 last:border-0 last:pb-0"
          >
            <p className="text-xs font-semibold text-muted-foreground">
              {item.label}
            </p>
            <p className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
              {item.value}
            </p>
          </div>
        ))}
      </div>
    </aside>
  );
}

function HabitHistory({
  checkins,
  habits,
}: {
  checkins: HabitCheckin[];
  habits: Habit[];
}) {
  const habitNames = new Map(habits.map((habit) => [habit.id, habit.name]));

  return (
    <DashboardCard className="p-6 lg:p-7">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-velora-linen text-foreground">
          <History aria-hidden="true" className="size-4" />
        </span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            This week
          </p>
          <h2 className="mt-1 text-xl font-extrabold tracking-tight text-foreground">
            Recent check-ins
          </h2>
        </div>
      </div>

      {checkins.length ? (
        <ul className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {checkins.map((checkin) => (
            <li key={checkin.id} className="rounded-[26px] bg-velora-linen p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-foreground">
                    {habitNames.get(checkin.habit_id) ?? "Habit unavailable"}
                  </p>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    {formatDate(checkin.checkin_date)}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
                  <CheckCircle2 aria-hidden="true" className="size-3" />
                  {checkin.count}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6 rounded-[26px] border border-dashed border-black/[0.12] bg-velora-linen px-5 py-8 text-center">
          <Target
            aria-hidden="true"
            className="mx-auto size-5 text-muted-foreground"
          />
          <p className="mt-3 text-sm font-bold text-foreground">
            No check-ins this week.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Your progress will appear here when you check in.
          </p>
        </div>
      )}
    </DashboardCard>
  );
}

function HabitRecoveryNotice({
  message,
  onRestore,
  pending,
}: {
  message: string;
  onRestore: () => void;
  pending: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      role="status"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-black/[0.06] bg-velora-linen px-4 py-3 text-sm"
    >
      <span className="font-medium text-foreground">{message}</span>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        className="rounded-full"
        onClick={onRestore}
      >
        <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5" />
        Restore
      </Button>
    </motion.div>
  );
}

function EmptyHabitsState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="mt-3 rounded-[26px] border border-dashed border-black/[0.12] bg-velora-linen px-5 py-8 text-center">
      <Target
        aria-hidden="true"
        className="mx-auto size-5 text-muted-foreground"
      />
      <p className="mt-3 text-sm font-bold text-foreground">No habits yet.</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Add a small practice you want to make consistent.
      </p>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-3 rounded-full"
        onClick={onCreate}
      >
        Add a habit
      </Button>
    </div>
  );
}

function HabitsSkeleton() {
  return (
    <div
      className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]"
      role="status"
      aria-label="Loading habits"
    >
      <div className="grid gap-3 md:grid-cols-2">
        {[0, 1].map((index) => (
          <div
            key={index}
            className="velora-skeleton h-[224px] rounded-lg"
          />
        ))}
      </div>
      <div className="velora-skeleton h-[224px] rounded-lg" />
      <span className="sr-only">Loading habits</span>
    </div>
  );
}
