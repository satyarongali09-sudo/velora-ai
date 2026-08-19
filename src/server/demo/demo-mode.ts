import "server-only";

// Preview fallback is opt-in and never changes production behavior by default.
export function isDemoModeEnabled() {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}

export async function withDemoReadFallback<T>(input: {
  demo: () => T;
  empty?: (value: T) => boolean;
  label: string;
  live: () => Promise<T>;
}): Promise<T> {
  try {
    const value = await input.live();
    if (isDemoModeEnabled() && input.empty?.(value)) return input.demo();
    return value;
  } catch (error) {
    if (!isDemoModeEnabled()) throw error;

    console.warn("Velora demo read fallback activated", {
      source: input.label,
      kind: error instanceof Error ? error.name : "unknown",
    });
    return input.demo();
  }
}
