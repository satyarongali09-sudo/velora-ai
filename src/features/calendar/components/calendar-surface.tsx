"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  LoaderCircle,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { DashboardCard } from "@/features/dashboard/components/dashboard-card";
import { type CreateCalendarEventInput } from "@/features/calendar/schemas";
import type {
  CalendarData,
  CalendarEvent,
  CalendarEventStatus,
  CalendarRange,
} from "@/features/calendar/types";
import {
  getCalendarBaseQueryKey,
  useCalendarQuery,
} from "@/features/calendar/hooks/use-calendar-query";
import {
  addDaysToDateValue,
  formatDayLabel,
  formatEventTime,
  formatWeekLabel,
  getBrowserTimeZone,
  getWeekDates,
  getWeekRange,
  moveWeek,
  toDateInputValue,
  toDateKey,
  toDateTimeInputValue,
  zonedValueToUtc,
} from "@/features/calendar/utils/calendar-date";
import type { Task } from "@/features/tasks/types";
import {
  createCalendarEventAction,
  deleteCalendarEventAction,
  updateCalendarEventAction,
} from "@/server/actions/calendar-actions";

const eventStatusOptions: CalendarEventStatus[] = [
  "confirmed",
  "tentative",
  "cancelled",
];

type CalendarSurfaceProps = {
  userId: string;
};

type EventFormValues = CreateCalendarEventInput;

function statusLabel(status: CalendarEventStatus) {
  return status.replace("_", " ");
}

export function CalendarSurface({ userId }: CalendarSurfaceProps) {
  const queryClient = useQueryClient();
  const [timeZone, setTimeZone] = useState("UTC");
  const [anchorDate, setAnchorDate] = useState<Date | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    setTimeZone(getBrowserTimeZone());
    setAnchorDate(new Date());
  }, []);

  const range: CalendarRange | null = anchorDate
    ? getWeekRange(anchorDate, timeZone)
    : null;
  const calendarQuery = useCalendarQuery(userId, range);
  const calendarQueryKey = getCalendarBaseQueryKey(userId);

  const createEvent = useMutation({
    mutationFn: createCalendarEventAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: () => setComposerOpen(false),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: calendarQueryKey }),
  });

  const updateEvent = useMutation({
    mutationFn: updateCalendarEventAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: calendarQueryKey }),
  });

  const deleteEvent = useMutation({
    mutationFn: deleteCalendarEventAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: () => setEditingEvent(null),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: calendarQueryKey }),
  });

  const data = calendarQuery.data;
  const visibleError =
    actionError ?? (calendarQuery.error as Error | null)?.message;

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <section className="pt-3 sm:pt-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">Calendar</p>
            <h1 className="mt-2 text-3xl font-semibold text-foreground sm:text-4xl">
              See the shape of your week.
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              Events and task deadlines together in one calm agenda.
            </p>
          </div>
          <Button
            type="button"
            className="shrink-0 gap-2 px-5"
            onClick={() => {
              setEditingEvent(null);
              setComposerOpen(true);
            }}
          >
            <Plus aria-hidden="true" className="size-4" />
            New event
          </Button>
        </div>

        <AnimatePresence initial={false}>
          {composerOpen ? (
            <CalendarEventForm
              key="calendar-event-composer"
              timeZone={timeZone}
              pending={createEvent.isPending}
              submitLabel="Create event"
              onCancel={() => setComposerOpen(false)}
              onSubmit={async (event) => {
                await createEvent.mutateAsync(event);
              }}
            />
          ) : null}
        </AnimatePresence>

        {visibleError ? (
          <ErrorNotice
            message={visibleError}
            onRetry={() => {
              setActionError(null);
              void calendarQuery.refetch();
            }}
          />
        ) : null}
      </section>

      {anchorDate ? (
        <CalendarWeek
          anchorDate={anchorDate}
          timeZone={timeZone}
          data={data}
          loading={calendarQuery.isLoading}
          mutationPending={updateEvent.isPending || deleteEvent.isPending}
          onPrevious={() =>
            setAnchorDate((current) => current && moveWeek(current, -1))
          }
          onNext={() =>
            setAnchorDate((current) => current && moveWeek(current, 1))
          }
          onToday={() => setAnchorDate(new Date())}
          onEdit={(event) => {
            setComposerOpen(false);
            setEditingEvent(event);
          }}
          onDelete={(id) => deleteEvent.mutate({ id })}
        />
      ) : (
        <CalendarSkeleton />
      )}

      <AnimatePresence initial={false}>
        {editingEvent ? (
          <DashboardCard key={editingEvent.id} className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Edit event
                </p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">
                  Update the plan
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className=""
                onClick={() => setEditingEvent(null)}
                aria-label="Close event editor"
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>
            <CalendarEventForm
              event={editingEvent}
              timeZone={timeZone}
              pending={updateEvent.isPending}
              submitLabel="Save changes"
              onCancel={() => setEditingEvent(null)}
              onSubmit={async (values) => {
                await updateEvent.mutateAsync({
                  id: editingEvent.id,
                  ...values,
                });
                setEditingEvent(null);
              }}
            />
          </DashboardCard>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

function CalendarWeek({
  anchorDate,
  timeZone,
  data,
  loading,
  mutationPending,
  onPrevious,
  onNext,
  onToday,
  onEdit,
  onDelete,
}: {
  anchorDate: Date;
  timeZone: string;
  data: CalendarData | undefined;
  loading: boolean;
  mutationPending: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onEdit: (event: CalendarEvent) => void;
  onDelete: (id: string) => void;
}) {
  const dates = getWeekDates(anchorDate);
  const todayKey = toDateKey(new Date(), timeZone);
  const totalItems = (data?.events.length ?? 0) + (data?.dueTasks.length ?? 0);
  const agendaDates = dates.filter((date) => {
    const dateKey = toDateKey(date, timeZone);
    return (
      data?.events.some(
        (event) => toDateKey(event.starts_at, timeZone) === dateKey,
      ) ||
      data?.dueTasks.some(
        (task) => task.due_at && toDateKey(task.due_at, timeZone) === dateKey,
      )
    );
  });

  return (
    <DashboardCard className="overflow-hidden p-0">
      <div className="flex flex-col gap-4 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Agenda</p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">
            {formatWeekLabel(anchorDate, timeZone)}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className=""
            onClick={onPrevious}
            aria-label="Previous week"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className=""
            onClick={onToday}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className=""
            onClick={onNext}
            aria-label="Next week"
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      {loading ? <CalendarSkeleton /> : null}

      {!loading && data ? (
        totalItems ? (
          <div className="divide-y divide-border">
            {agendaDates.map((date) => {
              const dateKey = toDateKey(date, timeZone);
              const dayEvents = data.events.filter(
                (event) => toDateKey(event.starts_at, timeZone) === dateKey,
              );
              const dayTasks = data.dueTasks.filter(
                (task) =>
                  task.due_at && toDateKey(task.due_at, timeZone) === dateKey,
              );

              return (
                <CalendarDay
                  key={dateKey}
                  date={date}
                  timeZone={timeZone}
                  isToday={dateKey === todayKey}
                  events={dayEvents}
                  tasks={dayTasks}
                  pending={mutationPending}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              );
            })}
          </div>
        ) : (
          <EmptyCalendarState />
        )
      ) : null}
    </DashboardCard>
  );
}

function CalendarDay({
  date,
  timeZone,
  isToday,
  events,
  tasks,
  pending,
  onEdit,
  onDelete,
}: {
  date: Date;
  timeZone: string;
  isToday: boolean;
  events: CalendarEvent[];
  tasks: Task[];
  pending: boolean;
  onEdit: (event: CalendarEvent) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <section className="grid gap-4 px-5 py-5 sm:grid-cols-[120px_minmax(0,1fr)] sm:px-6">
      <div>
        <p
          className={`text-sm font-semibold ${isToday ? "text-primary" : "text-foreground"}`}
        >
          {formatDayLabel(date, timeZone)}
        </p>
        {isToday ? <p className="mt-1 text-xs text-primary">Today</p> : null}
      </div>
      <div className="space-y-2">
        {events.map((event) => (
          <CalendarEventCard
            key={event.id}
            event={event}
            timeZone={timeZone}
            pending={pending}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
        {tasks.map((task) => (
          <div
            key={task.id}
            className="rounded-lg border border-dashed border-border bg-secondary/45 p-3"
          >
            <p className="text-xs font-medium text-muted-foreground">
              Task deadline
            </p>
            <p className="mt-1 truncate text-sm font-medium text-foreground">
              {task.title}
            </p>
            {task.due_at ? (
              <p className="mt-1 text-xs font-semibold text-muted-foreground">
                Due {formatEventTime(task.due_at, timeZone)}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

function CalendarEventCard({
  event,
  timeZone,
  pending,
  onEdit,
  onDelete,
}: {
  event: CalendarEvent;
  timeZone: string;
  pending: boolean;
  onEdit: (event: CalendarEvent) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 transition-colors hover:bg-secondary/45">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {event.title}
          </p>
          <p className="mt-1 text-xs font-semibold text-muted-foreground">
            {event.is_all_day
              ? "All day"
              : formatEventTime(event.starts_at, timeZone)}
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={pending}
            className="size-8"
            onClick={() => onEdit(event)}
            aria-label={`Edit ${event.title}`}
          >
            <Pencil aria-hidden="true" className="size-3" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={pending}
            className="size-8 text-destructive hover:text-destructive"
            onClick={() => onDelete(event.id)}
            aria-label={`Delete ${event.title}`}
          >
            <Trash2 aria-hidden="true" className="size-3" />
          </Button>
        </div>
      </div>
      {event.location ? (
        <p className="mt-2 flex items-center gap-1 truncate text-xs text-muted-foreground">
          <MapPin aria-hidden="true" className="size-3" />
          {event.location}
        </p>
      ) : null}
      {event.status !== "confirmed" ? (
        <p className="mt-2 text-xs font-semibold capitalize text-muted-foreground">
          {statusLabel(event.status)}
        </p>
      ) : null}
    </div>
  );
}

function CalendarEventForm({
  event,
  timeZone,
  pending,
  submitLabel,
  onCancel,
  onSubmit,
}: {
  event?: CalendarEvent;
  timeZone: string;
  pending: boolean;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (values: EventFormValues) => Promise<void>;
}) {
  const eventTimeZone = event?.timezone ?? timeZone;
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [location, setLocation] = useState(event?.location ?? "");
  const [isAllDay, setIsAllDay] = useState(event?.is_all_day ?? false);
  const [startsAt, setStartsAt] = useState(
    event
      ? event.is_all_day
        ? toDateInputValue(event.starts_at, eventTimeZone)
        : toDateTimeInputValue(event.starts_at, eventTimeZone)
      : "",
  );
  const [endsAt, setEndsAt] = useState(
    event
      ? event.is_all_day
        ? toDateInputValue(event.ends_at, eventTimeZone)
        : toDateTimeInputValue(event.ends_at, eventTimeZone)
      : "",
  );
  const [status, setStatus] = useState<CalendarEventStatus>(
    event?.status ?? "confirmed",
  );
  const [isBusy, setIsBusy] = useState(event?.is_busy ?? true);
  const [formError, setFormError] = useState<string | null>(null);

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setFormError(null);

    const eventEnd = isAllDay ? addDaysToDateValue(startsAt, 1) : endsAt;
    const startIso = zonedValueToUtc(
      isAllDay ? `${startsAt}T00:00` : startsAt,
      eventTimeZone,
    );
    const endIso = zonedValueToUtc(
      isAllDay ? `${eventEnd}T00:00` : eventEnd,
      eventTimeZone,
    );

    if (new Date(endIso) < new Date(startIso)) {
      setFormError("The event end must be on or after its start.");
      return;
    }

    try {
      await onSubmit({
        title,
        description: description.trim() || null,
        location: location.trim() || null,
        startsAt: startIso,
        endsAt: endIso,
        timezone: eventTimeZone,
        isAllDay,
        isBusy,
        status,
      });
    } catch {
      // Mutation state presents the failure while retaining the user's draft.
    }
  }

  return (
    <motion.form
      initial={{ opacity: 0, height: 0, y: -8 }}
      animate={{ opacity: 1, height: "auto", y: 0 }}
      exit={{ opacity: 0, height: 0, y: -8 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={submit}
      className="mt-7 overflow-hidden rounded-[28px] border border-black/[0.06] bg-velora-linen p-4"
    >
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_150px]">
        <label>
          <span className="sr-only">Event title</span>
          <input
            autoFocus
            required
            maxLength={240}
            value={title}
            onChange={(input) => setTitle(input.target.value)}
            placeholder="Name this event"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-medium outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="sr-only" htmlFor="calendar-event-status">
          Event status
        </label>
        <select
          id="calendar-event-status"
          value={status}
          onChange={(input) =>
            setStatus(input.target.value as CalendarEventStatus)
          }
          className="h-11 rounded-full border border-black/[0.08] bg-white px-4 text-sm font-semibold capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {eventStatusOptions.map((option) => (
            <option key={option} value={option}>
              {statusLabel(option)}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label>
          <span className="sr-only">Event location</span>
          <input
            maxLength={4_000}
            value={location}
            onChange={(input) => setLocation(input.target.value)}
            placeholder="Location (optional)"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="flex h-11 items-center gap-3 rounded-full bg-white px-4 text-sm font-semibold text-foreground">
          <input
            type="checkbox"
            checked={isAllDay}
            onChange={(input) => setIsAllDay(input.target.checked)}
            className="size-4 accent-black"
          />
          All-day event
        </label>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label>
          <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">
            Starts
          </span>
          <input
            required
            type={isAllDay ? "date" : "datetime-local"}
            value={startsAt}
            onChange={(input) => setStartsAt(input.target.value)}
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        {!isAllDay ? (
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-muted-foreground">
              Ends
            </span>
            <input
              required
              type="datetime-local"
              value={endsAt}
              onChange={(input) => setEndsAt(input.target.value)}
              className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        ) : (
          <div className="rounded-[20px] bg-white px-4 py-3 text-sm text-muted-foreground">
            All-day events end at the following midnight.
          </div>
        )}
      </div>
      <label className="mt-3 flex h-11 items-center gap-3 rounded-full bg-white px-4 text-sm font-semibold text-foreground">
        <input
          type="checkbox"
          checked={isBusy}
          onChange={(input) => setIsBusy(input.target.checked)}
          className="size-4 accent-black"
        />
        Blocks time on your calendar
      </label>
      <label className="mt-3 block">
        <span className="sr-only">Event description</span>
        <textarea
          maxLength={4_000}
          rows={3}
          value={description}
          onChange={(input) => setDescription(input.target.value)}
          placeholder="Add a short description (optional)"
          className="w-full resize-y rounded-[20px] border border-black/[0.08] bg-white px-4 py-3 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </label>
      <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <Clock3 aria-hidden="true" className="size-3.5" />
        Times use {eventTimeZone}.
      </p>
      {formError ? (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {formError}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          className="rounded-full"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={
            pending || !title.trim() || !startsAt || (!isAllDay && !endsAt)
          }
          className="gap-2 rounded-full"
        >
          {pending ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          {pending ? "Saving..." : submitLabel}
        </Button>
      </div>
    </motion.form>
  );
}

function EmptyCalendarState() {
  return (
    <div className="px-6 py-14 text-center">
      <CalendarDays
        aria-hidden="true"
        className="mx-auto size-6 text-muted-foreground"
      />
      <h2 className="mt-4 text-xl font-extrabold tracking-tight text-foreground">
        No events yet.
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        Create your first event to bring your calendar to life. Task deadlines
        will appear here when you set them.
      </p>
    </div>
  );
}

function ErrorNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
    >
      <span className="flex items-center gap-2 font-medium">
        <AlertTriangle aria-hidden="true" className="size-4" />
        {message}
      </span>
      <Button type="button" size="sm" variant="ghost" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function CalendarSkeleton() {
  return (
    <div role="status">
      <DashboardCard className="p-7">
        <div className="velora-skeleton h-8 w-48 rounded-lg" />
        <div className="mt-7 grid gap-3 md:grid-cols-7">
          {Array.from({ length: 7 }, (_, index) => (
            <div
              key={index}
              className="velora-skeleton h-52 rounded-lg"
            />
          ))}
        </div>
        <span className="sr-only">Loading calendar</span>
      </DashboardCard>
    </div>
  );
}
