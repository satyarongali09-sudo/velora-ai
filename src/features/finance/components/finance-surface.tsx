"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { DashboardCard } from "@/features/dashboard/components/dashboard-card";
import {
  getFinanceQueryKey,
  useFinanceQuery,
} from "@/features/finance/hooks/use-finance-query";
import type {
  CreateFinanceRecordInput,
  UpdateFinanceRecordInput,
} from "@/features/finance/schemas";
import type {
  FinanceCurrencyTotal,
  FinanceData,
  FinanceRecord,
  FinanceRecordType,
} from "@/features/finance/types";
import {
  createFinanceRecordAction,
  deleteFinanceRecordAction,
  restoreFinanceRecordAction,
  updateFinanceRecordAction,
} from "@/server/actions/finance-actions";

const transactionTypes: FinanceRecordType[] = ["expense", "income", "transfer"];

function localDateInput() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function localDateToIso(value: string) {
  return new Date(`${value}T00:00:00`).toISOString();
}

function isoToLocalDateInput(value: string) {
  const date = new Date(value);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatRecordType(value: FinanceRecordType) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatAmount(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function calculateTotals(records: FinanceRecord[]): FinanceCurrencyTotal[] {
  const totals = new Map<string, FinanceCurrencyTotal>();

  for (const record of records) {
    const current = totals.get(record.currency) ?? {
      currency: record.currency,
      expenses: 0,
      income: 0,
      net: 0,
    };
    const amount = Number(record.amount);

    if (record.record_type === "income") {
      current.income += amount;
      current.net += amount;
    } else if (record.record_type === "expense") {
      current.expenses += amount;
      current.net -= amount;
    }

    totals.set(record.currency, current);
  }

  return [...totals.values()].sort((left, right) =>
    left.currency.localeCompare(right.currency),
  );
}

function updateFinanceData(
  data: FinanceData | undefined,
  transactions: FinanceRecord[],
) {
  if (!data) return data;

  return { transactions, totals: calculateTotals(transactions) };
}

function createOptimisticRecord(
  id: string,
  input: CreateFinanceRecordInput,
): FinanceRecord {
  const now = new Date().toISOString();

  return {
    id,
    user_id: "",
    record_type: input.recordType,
    amount: input.amount,
    currency: input.currency,
    category: input.category?.trim() || null,
    occurred_at: input.occurredAt,
    note: input.note?.trim() || null,
    metadata: {},
    created_at: now,
    updated_at: now,
    deleted_at: null,
  };
}

function applyTransactionUpdate(
  record: FinanceRecord,
  input: UpdateFinanceRecordInput,
): FinanceRecord {
  return {
    ...record,
    record_type: input.recordType ?? record.record_type,
    amount: input.amount ?? record.amount,
    currency: input.currency ?? record.currency,
    category:
      input.category === undefined
        ? record.category
        : input.category?.trim() || null,
    occurred_at: input.occurredAt ?? record.occurred_at,
    note: input.note === undefined ? record.note : input.note?.trim() || null,
    updated_at: new Date().toISOString(),
  };
}

type FinanceSurfaceProps = {
  userId: string;
};

export function FinanceSurface({ userId }: FinanceSurfaceProps) {
  const queryClient = useQueryClient();
  const financeQueryKey = getFinanceQueryKey(userId);
  const financeQuery = useFinanceQuery(userId);
  const [composerOpen, setComposerOpen] = useState(false);
  const [filter, setFilter] = useState<FinanceRecordType | "all">("all");
  const [actionError, setActionError] = useState<string | null>(null);
  const [recentlyDeleted, setRecentlyDeleted] = useState<FinanceRecord | null>(
    null,
  );
  const data = financeQuery.data;

  function setFinanceData(
    updater: (current: FinanceData | undefined) => FinanceData | undefined,
  ) {
    queryClient.setQueryData<FinanceData>(financeQueryKey, updater);
  }

  function invalidateFinance() {
    void queryClient.invalidateQueries({ queryKey: financeQueryKey });
  }

  const createTransaction = useMutation({
    mutationFn: ({ transaction }: { transaction: CreateFinanceRecordInput }) =>
      createFinanceRecordAction(transaction),
    onMutate: async ({ transaction }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: financeQueryKey });
      const previous = queryClient.getQueryData<FinanceData>(financeQueryKey);
      const optimistic = createOptimisticRecord(
        `optimistic-${crypto.randomUUID()}`,
        transaction,
      );
      setFinanceData((current) =>
        updateFinanceData(current, [
          optimistic,
          ...(current?.transactions ?? []),
        ]),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(financeQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (record) => {
      setFinanceData((current) =>
        updateFinanceData(current, [
          record,
          ...(current?.transactions ?? []).filter(
            (transaction) => !transaction.id.startsWith("optimistic-"),
          ),
        ]),
      );
      setComposerOpen(false);
    },
    onSettled: invalidateFinance,
  });

  const updateTransaction = useMutation({
    mutationFn: updateFinanceRecordAction,
    onMutate: async (input) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: financeQueryKey });
      const previous = queryClient.getQueryData<FinanceData>(financeQueryKey);
      setFinanceData((current) =>
        updateFinanceData(
          current,
          (current?.transactions ?? []).map((record) =>
            record.id === input.id
              ? applyTransactionUpdate(record, input)
              : record,
          ),
        ),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(financeQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (record) => {
      setFinanceData((current) =>
        updateFinanceData(
          current,
          (current?.transactions ?? []).map((item) =>
            item.id === record.id ? record : item,
          ),
        ),
      );
    },
    onSettled: invalidateFinance,
  });

  const deleteTransaction = useMutation({
    mutationFn: deleteFinanceRecordAction,
    onMutate: async ({ id }) => {
      setActionError(null);
      await queryClient.cancelQueries({ queryKey: financeQueryKey });
      const previous = queryClient.getQueryData<FinanceData>(financeQueryKey);
      setFinanceData((current) =>
        updateFinanceData(
          current,
          (current?.transactions ?? []).filter((record) => record.id !== id),
        ),
      );
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(financeQueryKey, context?.previous);
      setActionError(error.message);
    },
    onSuccess: (_result, { id }, context) => {
      setRecentlyDeleted(
        context?.previous?.transactions.find((record) => record.id === id) ??
          null,
      );
    },
    onSettled: invalidateFinance,
  });

  const restoreTransaction = useMutation({
    mutationFn: restoreFinanceRecordAction,
    onMutate: () => setActionError(null),
    onError: (error) => setActionError(error.message),
    onSuccess: (record) => {
      setFinanceData((current) =>
        updateFinanceData(current, [
          record,
          ...(current?.transactions ?? []).filter(
            (item) => item.id !== record.id,
          ),
        ]),
      );
      setRecentlyDeleted(null);
    },
    onSettled: invalidateFinance,
  });

  const isMutating =
    createTransaction.isPending ||
    updateTransaction.isPending ||
    deleteTransaction.isPending ||
    restoreTransaction.isPending;
  const visibleError =
    actionError ?? (financeQuery.error as Error | null)?.message;
  const visibleTransactions = useMemo(
    () =>
      (data?.transactions ?? []).filter(
        (record) => filter === "all" || record.record_type === filter,
      ),
    [data?.transactions, filter],
  );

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
              Finance
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-foreground lg:text-4xl">
              Keep your records clear.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Transactions remain private to your account. Totals stay separate
              by currency, without invented conversions.
            </p>
          </div>
          <Button
            type="button"
            className="shrink-0 gap-2 rounded-full px-5"
            onClick={() => setComposerOpen(true)}
          >
            <Plus aria-hidden="true" className="size-4" />
            Add transaction
          </Button>
        </div>

        <AnimatePresence initial={false}>
          {composerOpen ? (
            <TransactionComposer
              key="composer"
              pending={createTransaction.isPending}
              onCancel={() => setComposerOpen(false)}
              onSubmit={(transaction) =>
                createTransaction.mutate({ transaction })
              }
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {recentlyDeleted ? (
            <TransactionRecoveryNotice
              key={`deleted-${recentlyDeleted.id}`}
              message="Transaction archived."
              pending={restoreTransaction.isPending}
              onRestore={() =>
                restoreTransaction.mutate({ id: recentlyDeleted.id })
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
                void financeQuery.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        ) : null}

        {financeQuery.isLoading ? <FinanceSkeleton /> : null}

        {!financeQuery.isLoading && data ? (
          <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-sm font-bold text-foreground">
                  Transactions
                </h2>
                <label>
                  <span className="sr-only">Filter transactions</span>
                  <select
                    value={filter}
                    onChange={(event) =>
                      setFilter(event.target.value as FinanceRecordType | "all")
                    }
                    className="h-10 rounded-full border border-black/[0.08] bg-white px-4 text-xs font-semibold capitalize outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="all">All transactions</option>
                    {transactionTypes.map((type) => (
                      <option key={type} value={type}>
                        {formatRecordType(type)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {visibleTransactions.length ? (
                <motion.ul layout className="mt-3 space-y-2">
                  <AnimatePresence initial={false}>
                    {visibleTransactions.map((record) => (
                      <TransactionRow
                        key={record.id}
                        record={record}
                        pending={isMutating}
                        onUpdate={(input) => updateTransaction.mutate(input)}
                        onDelete={() =>
                          deleteTransaction.mutate({ id: record.id })
                        }
                      />
                    ))}
                  </AnimatePresence>
                </motion.ul>
              ) : (
                <EmptyTransactionsState
                  filtered={filter !== "all"}
                  onCreate={() => setComposerOpen(true)}
                />
              )}
            </div>

            <FinanceTotals totals={data.totals} />
          </div>
        ) : null}
      </DashboardCard>
    </motion.div>
  );
}

function TransactionComposer({
  onCancel,
  onSubmit,
  pending,
}: {
  onCancel: () => void;
  onSubmit: (transaction: CreateFinanceRecordInput) => void;
  pending: boolean;
}) {
  const [recordType, setRecordType] = useState<FinanceRecordType>("expense");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(() => localDateInput());
  const [note, setNote] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit({
      recordType,
      amount: Number(amount),
      currency,
      category,
      occurredAt: localDateToIso(date),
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
      <div className="grid gap-3 lg:grid-cols-[130px_minmax(0,1fr)_100px_150px_auto]">
        <label>
          <span className="sr-only">Transaction type</span>
          <select
            value={recordType}
            onChange={(event) =>
              setRecordType(event.target.value as FinanceRecordType)
            }
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {transactionTypes.map((type) => (
              <option key={type} value={type}>
                {formatRecordType(type)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Amount</span>
          <input
            autoFocus
            required
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="Amount"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-medium outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label>
          <span className="sr-only">Currency</span>
          <input
            required
            maxLength={3}
            value={currency}
            onChange={(event) => setCurrency(event.target.value.toUpperCase())}
            placeholder="USD"
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm font-semibold uppercase outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label>
          <span className="sr-only">Transaction date</span>
          <input
            required
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="h-11 w-full rounded-full border border-black/[0.08] bg-white px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={pending || Number(amount) <= 0 || currency.length !== 3}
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
            aria-label="Close transaction form"
          >
            <X aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label>
          <span className="sr-only">Category</span>
          <input
            maxLength={120}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Category (optional)"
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

function TransactionRow({
  onDelete,
  onUpdate,
  pending,
  record,
}: {
  onDelete: () => void;
  onUpdate: (input: UpdateFinanceRecordInput) => void;
  pending: boolean;
  record: FinanceRecord;
}) {
  const [editing, setEditing] = useState(false);
  const [recordType, setRecordType] = useState<FinanceRecordType>(
    record.record_type,
  );
  const [amount, setAmount] = useState(String(record.amount));
  const [currency, setCurrency] = useState(record.currency);
  const [category, setCategory] = useState(record.category ?? "");
  const [date, setDate] = useState(isoToLocalDateInput(record.occurred_at));
  const [note, setNote] = useState(record.note ?? "");

  function reset() {
    setRecordType(record.record_type);
    setAmount(String(record.amount));
    setCurrency(record.currency);
    setCategory(record.category ?? "");
    setDate(isoToLocalDateInput(record.occurred_at));
    setNote(record.note ?? "");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onUpdate({
      id: record.id,
      recordType,
      amount: Number(amount),
      currency,
      category,
      occurredAt: localDateToIso(date),
      note,
    });
    setEditing(false);
  }

  const TypeIcon =
    record.record_type === "income"
      ? ArrowDownLeft
      : record.record_type === "expense"
        ? ArrowUpRight
        : ArrowLeftRight;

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
          <label className="sr-only" htmlFor={`record-type-${record.id}`}>
            Transaction type
          </label>
          <select
            id={`record-type-${record.id}`}
            value={recordType}
            onChange={(event) =>
              setRecordType(event.target.value as FinanceRecordType)
            }
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {transactionTypes.map((type) => (
              <option key={type} value={type}>
                {formatRecordType(type)}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor={`record-amount-${record.id}`}>
            Amount
          </label>
          <input
            id={`record-amount-${record.id}`}
            required
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`record-currency-${record.id}`}>
            Currency
          </label>
          <input
            id={`record-currency-${record.id}`}
            required
            maxLength={3}
            value={currency}
            onChange={(event) => setCurrency(event.target.value.toUpperCase())}
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm font-semibold uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`record-date-${record.id}`}>
            Transaction date
          </label>
          <input
            id={`record-date-${record.id}`}
            required
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`record-category-${record.id}`}>
            Category
          </label>
          <input
            id={`record-category-${record.id}`}
            maxLength={120}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Category"
            className="h-10 rounded-full border border-black/[0.08] bg-white px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="sr-only" htmlFor={`record-note-${record.id}`}>
            Note
          </label>
          <input
            id={`record-note-${record.id}`}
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
              disabled={pending || Number(amount) <= 0 || currency.length !== 3}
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
            <TypeIcon aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-foreground">
              {record.category ?? formatRecordType(record.record_type)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDate(record.occurred_at)}
              {record.note ? ` · ${record.note}` : ""}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm font-extrabold text-foreground">
              {formatAmount(Number(record.amount), record.currency)}
            </p>
            <p className="mt-1 text-[11px] font-semibold capitalize text-muted-foreground">
              {record.record_type}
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
              aria-label={`Edit transaction for ${record.category ?? formatRecordType(record.record_type)}`}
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
              aria-label={`Archive transaction for ${record.category ?? formatRecordType(record.record_type)}`}
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </motion.li>
  );
}

function FinanceTotals({ totals }: { totals: FinanceCurrencyTotal[] }) {
  return (
    <aside className="rounded-[30px] bg-velora-linen p-5 lg:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        Totals
      </p>
      {totals.length ? (
        <div className="mt-5 space-y-5">
          {totals.map((total) => (
            <div
              key={total.currency}
              className="border-b border-black/[0.06] pb-5 last:border-0 last:pb-0"
            >
              <p className="text-xs font-semibold text-muted-foreground">
                {total.currency}
              </p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
                {formatAmount(total.net, total.currency)}
              </p>
              <div className="mt-3 flex justify-between gap-3 text-xs font-medium text-muted-foreground">
                <span>In {formatAmount(total.income, total.currency)}</span>
                <span>Out {formatAmount(total.expenses, total.currency)}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-5 rounded-[24px] bg-white px-4 py-5 text-sm leading-6 text-muted-foreground">
          Add a transaction to see totals here.
        </div>
      )}
    </aside>
  );
}

function EmptyTransactionsState({
  filtered,
  onCreate,
}: {
  filtered: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="mt-3 rounded-[26px] border border-dashed border-black/[0.12] bg-velora-linen px-5 py-8 text-center">
      <WalletCards
        aria-hidden="true"
        className="mx-auto size-5 text-muted-foreground"
      />
      <p className="mt-3 text-sm font-bold text-foreground">
        {filtered ? "No matching transactions." : "No financial records yet."}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {filtered
          ? "Choose another filter or add a new transaction."
          : "Add your first transaction to build a clear record."}
      </p>
      {!filtered ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-3 rounded-full"
          onClick={onCreate}
        >
          Add a transaction
        </Button>
      ) : null}
    </div>
  );
}

function TransactionRecoveryNotice({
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

function FinanceSkeleton() {
  return (
    <div
      className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"
      role="status"
      aria-label="Loading finance records"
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
      <span className="sr-only">Loading finance records</span>
    </div>
  );
}
