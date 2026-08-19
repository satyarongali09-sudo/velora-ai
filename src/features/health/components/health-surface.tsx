"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  HeartPulse,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { DashboardCard } from "@/features/dashboard/components/dashboard-card";
import {
  getHealthQueryKey,
  useHealthQuery,
} from "@/features/health/hooks/use-health-query";
import type {
  CreateHealthRecordInput,
  UpdateHealthRecordInput,
} from "@/features/health/schemas";
import type {
  HealthData,
  HealthRecord,
  HealthSummary,
} from "@/features/health/types";
import {
  createHealthRecordAction,
  deleteHealthRecordAction,
  restoreHealthRecordAction,
  updateHealthRecordAction,
} from "@/server/actions/health-actions";

function localDateTimeInput(value = new Date()) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  const hour = String(value.getHours()).padStart(2, "0");
  const minute = String(value.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hour}:${minute}`;
}

function isoToLocalDateTimeInput(value: string) {
  return localDateTimeInput(new Date(value));
}

function localDateTimeToIso(value: string) {
  return new Date(value).toISOString();
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatValue(record: HealthRecord) {
  if (record.value === null) return "No value";

  const value = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
  }).format(Number(record.value));

  return record.unit ? `${value} ${record.unit}` : value;
}

function updateHealthData(
  data: HealthData | undefined,
  records: HealthRecord[],
) {
  if (!data) return data;

  const sortedRecords = [...records].sort((left, right) => {
    const recordedAtDifference =
      new Date(right.recorded_at).getTime() -
      new Date(left.recorded_at).getTime();

    if (recordedAtDifference !== 0) return recordedAtDifference;

    return (
      new Date(right.created_at).getTime() - new Date(left.created_at).getTime()
    );
  });

  return {
    records: sortedRecords,
    summary: {
      latestRecord: sortedRecords[0] ?? null,
      recordCount: sortedRecords.length,
    },
  };
}

function createOptimisticRecord(
  id: string,
  input: CreateHealthRecordInput,
): HealthRecord {
  const now = new Date().toISOString();

  return {
    id,
    user_id: "",
    record_type: input.recordType,
    value: input.value ?? null,
    unit: input.unit?.trim() || null,
    recorded_at: input.recordedAt,
    note: input.note?.trim() || null,
    source: input.source?.trim() || null,
    metadata: {},
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

function applyRecordUpdate(
  record: HealthRecord,
  input: UpdateHealthRecordInput,
): HealthRecord {
  return {
    ...record,
    record_type: input.recordType ?? record.record_type,
    value: input.value === undefined ? record.value : input.value,
    unit: input.unit === undefined ? record.unit : input.unit?.trim() || null,
    recorded_at: input.recordedAt ?? record.recorded_at,
    note: input.note === undefined ? record.note : input.note?.trim() || null,
    source:
      input.source === undefined ? record.source : input.source?.trim() || null,
    updated_at: new Date().toISOString(),
  };
}

type HealthSurfaceProps = {
  userId: string;
};

export function HealthSurface({ userId }: HealthSurfaceProps) {
  const queryClient = useQueryClient();
  const healthQueryKey = getHealthQueryKey(userId);
  const healthQuery = useHealthQuery(userId);
  const [composerOpen, setComposerOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [recentlyDeleted, setRecentlyDeleted] = useState<HealthRecord | null>(
    null,
  );
  const data = healthQuery.data;

  function setHealthData(
    updater: (current: HealthData | undefined) => HealthData | undefined,
  ) {
    queryClient.setQueryData<HealthData>(healthQueryKey, updater);
  }

  function invalidateHealth() {
    void queryClient.invalidateQueries({ queryKey: healthQueryKey });
  }

  const createRecord = useMutation({
    mutationFn: ({ record }: { record: CreateHealthRecordInput }) =>
      createHealthRecordAction(record),
    onMutate: async ({ record }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: healthQueryKey });
      const previous = queryClient.getQueryData<HealthData>(healthQueryKey);
      const optimistic = createOptimisticRecord(
        `optimistic-${crypto.randomUUID()}`,
        record,
      );

      setHealthData((current) =>
        updateHealthData(current, [optimistic, ...(current?.records ?? [])]),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(healthQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (record) => {
      setHealthData((current) =>
        updateHealthData(current, [
          record,
          ...(current?.records ?? []).filter(
            (item) => !item.id.startsWith("optimistic-"),
          ),
        ]),
      );
      setComposerOpen(false);
    },
    onSettled: invalidateHealth,
  });

  const updateRecord = useMutation({
    mutationFn: updateHealthRecordAction,
    onMutate: async (input) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: healthQueryKey });
      const previous = queryClient.getQueryData<HealthData>(healthQueryKey);
      setHealthData((current) =>
        updateHealthData(
          current,
          (current?.records ?? []).map((record) =>
            record.id === input.id ? applyRecordUpdate(record, input) : record,
          ),
        ),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(healthQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (record) => {
      setHealthData((current) =>
        updateHealthData(
          current,
          (current?.records ?? []).map((item) =>
            item.id === record.id ? record : item,
          ),
        ),
      );
    },
    onSettled: invalidateHealth,
  });

  const deleteRecord = useMutation({
    mutationFn: deleteHealthRecordAction,
    onMutate: async ({ id }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: healthQueryKey });
      const previous = queryClient.getQueryData<HealthData>(healthQueryKey);
      setHealthData((current) =>
        updateHealthData(
          current,
          (current?.records ?? []).filter((record) => record.id !== id),
        ),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(healthQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (_result, { id }, context) => {
      setRecentlyDeleted(
        context?.previous?.records.find((record) => record.id === id) ?? null,
      );
    },
    onSettled: invalidateHealth,
  });

  const restoreRecord = useMutation({
    mutationFn: restoreHealthRecordAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (record) => {
      setHealthData((current) =>
        updateHealthData(current, [
          record,
          ...(current?.records ?? []).filter((item) => item.id !== record.id),
        ]),
      );
      setRecentlyDeleted(null);
    },
    onSettled: invalidateHealth,
  });

  const isMutating =
    createRecord.isPending ||
    updateRecord.isPending ||
    deleteRecord.isPending ||
    restoreRecord.isPending;
  const visibleError =
    actionError ?? (healthQuery.error as Error | null)?.message;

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
              Health
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-foreground lg:text-4xl">
              Keep a private record.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Log what you choose to track. Velora keeps the history clear,
              private, and free from medical interpretation.
            </p>
          </div>
          <Button
            type="button"
            className="shrink-0 gap-2 rounded-full px-5"
            onClick={() => setComposerOpen(true)}
          >
            <Plus aria-hidden="true" className="size-4" />
            Add record
          </Button>
        </div>

        <AnimatePresence initial={false}>
          {composerOpen ? (
            <HealthRecordComposer
              key="composer"
              pending={createRecord.isPending}
              onCancel={() => setComposerOpen(false)}
              onSubmit={(record) => createRecord.mutate({ record })}
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {recentlyDeleted ? (
            <RecoveryNotice
              key={`deleted-${recentlyDeleted.id}`}
              pending={restoreRecord.isPending}
              onRestore={() => restoreRecord.mutate({ id: recentlyDeleted.id })}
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
                void healthQuery.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        ) : null}

        {healthQuery.isLoading ? <HealthSkeleton /> : null}

        {!healthQuery.isLoading && data ? (
          <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div>
              <h2 className="text-sm font-bold text-foreground">History</h2>
              {data.records.length ? (
                <motion.ul layout className="mt-3 space-y-2">
                  <AnimatePresence initial={false}>
                    {data.records.map((record) => (
                      <HealthRecordRow
                        key={record.id}
                        pending={isMutating}
                        record={record}
                        onDelete={() => deleteRecord.mutate({ id: record.id })}
                        onUpdate={(input) => updateRecord.mutate(input)}
                      />
                    ))}
                  </AnimatePresence>
                </motion.ul>
              ) : (
                <EmptyHealthState onCreate={() => setComposerOpen(true)} />
              )}
            </div>

            <HealthSummaryPanel summary={data.summary} />
          </div>
        ) : null}
      </DashboardCard>
    </motion.div>
  );
}

function HealthRecordComposer({
  onCancel,
  onSubmit,
  pending,
}: {
  onCancel: () => void;
  onSubmit: (record: CreateHealthRecordInput) => void;
  pending: boolean;
}) {
  const [recordType, setRecordType] = useState("");
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("");
  const [recordedAt, setRecordedAt] = useState(() => localDateTimeInput());
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const numericValue = value.trim() === "" ? undefined : Number(value);
  const valueIsValid =
    numericValue === undefined || Number.isFinite(numericValue);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({
      recordType,
      value: numericValue,
      unit,
      recordedAt: localDateTimeToIso(recordedAt),
      source,
      note,
    });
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
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_130px_120px_190px_auto]">
        <label>
          <span className="sr-only">Metric name</span>
          <input
            autoFocus
            required
            maxLength={64}
            value={recordType}
            onChange={(event) => setRecordType(event.target.value)}
            placeholder="Metric or record type"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-medium outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label>
          <span className="sr-only">Value</span>
          <input
            type="number"
            step="any"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Value"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label>
          <span className="sr-only">Unit</span>
          <input
            maxLength={32}
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            placeholder="Unit"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label>
          <span className="sr-only">Recorded date and time</span>
          <input
            required
            type="datetime-local"
            max={localDateTimeInput()}
            value={recordedAt}
            onChange={(event) => setRecordedAt(event.target.value)}
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={pending || !recordType.trim() || !valueIsValid}
            className="h-11 rounded-full px-5"
          >
            {pending ? (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            ) : (
              "Add"
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-full"
            onClick={onCancel}
            aria-label="Close health record form"
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label>
          <span className="sr-only">Source</span>
          <input
            maxLength={120}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            placeholder="Source (optional)"
            className="h-10 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label>
          <span className="sr-only">Note</span>
          <input
            maxLength={2_000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Note (optional)"
            className="h-10 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>
    </motion.form>
  );
}

function HealthRecordRow({
  onDelete,
  onUpdate,
  pending,
  record,
}: {
  onDelete: () => void;
  onUpdate: (input: UpdateHealthRecordInput) => void;
  pending: boolean;
  record: HealthRecord;
}) {
  const [editing, setEditing] = useState(false);
  const [recordType, setRecordType] = useState(record.record_type);
  const [value, setValue] = useState(
    record.value === null ? "" : String(record.value),
  );
  const [unit, setUnit] = useState(record.unit ?? "");
  const [recordedAt, setRecordedAt] = useState(
    isoToLocalDateTimeInput(record.recorded_at),
  );
  const [source, setSource] = useState(record.source ?? "");
  const [note, setNote] = useState(record.note ?? "");
  const numericValue = value.trim() === "" ? null : Number(value);
  const valueIsValid = numericValue === null || Number.isFinite(numericValue);

  function reset() {
    setRecordType(record.record_type);
    setValue(record.value === null ? "" : String(record.value));
    setUnit(record.unit ?? "");
    setRecordedAt(isoToLocalDateTimeInput(record.recorded_at));
    setSource(record.source ?? "");
    setNote(record.note ?? "");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onUpdate({
      id: record.id,
      recordType,
      value: numericValue,
      unit,
      recordedAt: localDateTimeToIso(recordedAt),
      source,
      note,
    });
    setEditing(false);
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -14 }}
      className="rounded-[24px] bg-velora-linen p-3 transition hover:bg-black/[0.045]"
    >
      {editing ? (
        <form onSubmit={submit} className="grid gap-3 p-1 sm:grid-cols-2">
          <label className="sr-only" htmlFor={`health-type-${record.id}`}>
            Metric name
          </label>
          <input
            id={`health-type-${record.id}`}
            required
            maxLength={64}
            value={recordType}
            onChange={(event) => setRecordType(event.target.value)}
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`health-value-${record.id}`}>
            Value
          </label>
          <input
            id={`health-value-${record.id}`}
            type="number"
            step="any"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Value"
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`health-unit-${record.id}`}>
            Unit
          </label>
          <input
            id={`health-unit-${record.id}`}
            maxLength={32}
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            placeholder="Unit"
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`health-date-${record.id}`}>
            Recorded date and time
          </label>
          <input
            id={`health-date-${record.id}`}
            required
            type="datetime-local"
            max={localDateTimeInput()}
            value={recordedAt}
            onChange={(event) => setRecordedAt(event.target.value)}
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`health-source-${record.id}`}>
            Source
          </label>
          <input
            id={`health-source-${record.id}`}
            maxLength={120}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            placeholder="Source"
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`health-note-${record.id}`}>
            Note
          </label>
          <input
            id={`health-note-${record.id}`}
            maxLength={2_000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Note"
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex gap-2 sm:col-span-2">
            <Button
              type="submit"
              size="sm"
              disabled={pending || !recordType.trim() || !valueIsValid}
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
              onClick={() => {
                reset();
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-foreground">
            <HeartPulse aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-foreground">
              {record.record_type}
            </p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {formatDateTime(record.recorded_at)}
              {record.source ? ` - ${record.source}` : ""}
              {record.note ? ` - ${record.note}` : ""}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm font-extrabold text-foreground">
              {formatValue(record)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
              Record
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending}
              className="size-8 rounded-full"
              onClick={() => setEditing(true)}
              aria-label={`Edit ${record.record_type} health record`}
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
              aria-label={`Archive ${record.record_type} health record`}
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </motion.li>
  );
}

function HealthSummaryPanel({ summary }: { summary: HealthSummary }) {
  return (
    <aside className="rounded-[30px] bg-velora-linen p-5 lg:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        Summary
      </p>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-foreground">
        {summary.recordCount}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {summary.recordCount === 1 ? "record" : "records"}
      </p>

      {summary.latestRecord ? (
        <div className="mt-6 border-t border-black/[0.06] pt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Latest record
          </p>
          <p className="mt-3 truncate text-lg font-extrabold tracking-tight text-foreground">
            {summary.latestRecord.record_type}
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {formatValue(summary.latestRecord)}
          </p>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            {formatDateTime(summary.latestRecord.recorded_at)}
          </p>
        </div>
      ) : (
        <p className="mt-6 rounded-[24px] bg-white px-4 py-5 text-sm leading-6 text-muted-foreground">
          Add a health record to see a simple, factual summary here.
        </p>
      )}
    </aside>
  );
}

function EmptyHealthState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="mt-3 rounded-[26px] border border-dashed border-black/[0.12] bg-velora-linen px-5 py-8 text-center">
      <HeartPulse
        aria-hidden="true"
        className="mx-auto size-5 text-muted-foreground"
      />
      <p className="mt-3 text-sm font-bold text-foreground">
        No health records yet.
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Add your first health record when you are ready.
      </p>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-3 rounded-full"
        onClick={onCreate}
      >
        Add a record
      </Button>
    </div>
  );
}

function RecoveryNotice({
  onRestore,
  pending,
}: {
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
      <span className="font-medium text-foreground">
        Health record archived.
      </span>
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

function HealthSkeleton() {
  return (
    <div
      className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"
      role="status"
      aria-label="Loading health records"
    >
      <div className="space-y-2">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="velora-skeleton h-[74px] rounded-lg"
          />
        ))}
      </div>
      <div className="velora-skeleton h-[250px] rounded-lg" />
      <span className="sr-only">Loading health records</span>
    </div>
  );
}
