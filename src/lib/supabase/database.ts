import type { SupabaseClient } from "@supabase/supabase-js";

import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database, Json } from "@/types/supabase";

type SupabaseAppClient = SupabaseClient<Database>;
type ChainableQuery = {
  eq(column: string, value: Json): ChainableQuery;
  neq(column: string, value: Json): ChainableQuery;
  gt(column: string, value: Json): ChainableQuery;
  gte(column: string, value: Json): ChainableQuery;
  lt(column: string, value: Json): ChainableQuery;
  lte(column: string, value: Json): ChainableQuery;
  ilike(column: string, value: string): ChainableQuery;
  range(from: number, to: number): ChainableQuery;
};

export type QueryFilter = {
  column: string;
  operator?: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "ilike";
  value: Json;
};

export type PaginationOptions = {
  page?: number;
  pageSize?: number;
};

export type SelectOptions = PaginationOptions & {
  columns?: string;
  filters?: QueryFilter[];
  search?: {
    column: string;
    query: string;
  };
  orderBy?: {
    column: string;
    ascending?: boolean;
  };
};

function applyFilters<Query extends ChainableQuery>(
  query: Query,
  filters: QueryFilter[] = [],
) {
  return filters.reduce((currentQuery, filter) => {
    const operator = filter.operator ?? "eq";

    if (operator === "ilike") {
      return currentQuery.ilike(filter.column, String(filter.value)) as Query;
    }

    return currentQuery[operator](filter.column, filter.value) as Query;
  }, query);
}

function applyPagination<Query extends Pick<ChainableQuery, "range">>(
  query: Query,
  options: PaginationOptions,
) {
  if (!options.page || !options.pageSize) {
    return query;
  }

  const from = (options.page - 1) * options.pageSize;
  const to = from + options.pageSize - 1;

  return query.range(from, to) as unknown as Query;
}

export async function selectRows<Row extends Record<string, unknown>>(
  client: SupabaseAppClient,
  table: string,
  options: SelectOptions = {},
) {
  let query = client
    .from(table)
    .select(options.columns ?? "*", { count: "exact" });

  query = applyFilters(query, options.filters);

  if (options.search?.query) {
    query = query.ilike(options.search.column, `%${options.search.query}%`);
  }

  if (options.orderBy) {
    query = query.order(options.orderBy.column, {
      ascending: options.orderBy.ascending ?? true,
    });
  }

  query = applyPagination(query, options);

  const { data, error, count } = await query;

  return {
    data: throwIfSupabaseError((data ?? []) as unknown as Row[], error),
    count,
  };
}

export async function insertRow<Row extends Record<string, unknown>>(
  client: SupabaseAppClient,
  table: string,
  values: Record<string, Json | undefined>,
) {
  const { data, error } = await client
    .from(table)
    .insert(values)
    .select()
    .single();

  return throwIfSupabaseError(data as unknown as Row, error);
}

export async function updateRows<Row extends Record<string, unknown>>(
  client: SupabaseAppClient,
  table: string,
  values: Record<string, Json | undefined>,
  filters: QueryFilter[],
) {
  let query = client.from(table).update(values).select();
  query = applyFilters(query, filters);
  const { data, error } = await query;

  return throwIfSupabaseError((data ?? []) as unknown as Row[], error);
}

export async function deleteRows<Row extends Record<string, unknown>>(
  client: SupabaseAppClient,
  table: string,
  filters: QueryFilter[],
) {
  let query = client.from(table).delete().select();
  query = applyFilters(query, filters);
  const { data, error } = await query;

  return throwIfSupabaseError((data ?? []) as unknown as Row[], error);
}

export async function runRpc<Result>(
  client: SupabaseAppClient,
  functionName: string,
  args: Record<string, Json> = {},
) {
  const { data, error } = await client.rpc(functionName, args);

  return throwIfSupabaseError(data as Result, error);
}
