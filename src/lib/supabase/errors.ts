type SupabaseLikeError = {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
  status?: number;
};

export class SupabaseRequestError extends Error {
  code?: string;
  details?: string;
  hint?: string;
  status?: number;

  constructor(error: SupabaseLikeError, fallback = "Supabase request failed.") {
    super(error.message ?? fallback);
    this.name = "SupabaseRequestError";
    this.code = error.code;
    this.details = error.details;
    this.hint = error.hint;
    this.status = error.status;
  }
}

export function throwIfSupabaseError<T>(
  data: T,
  error: SupabaseLikeError | null,
): T {
  if (error) {
    throw new SupabaseRequestError(error);
  }

  return data;
}
