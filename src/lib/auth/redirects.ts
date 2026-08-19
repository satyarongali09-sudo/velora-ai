const redirectBaseUrl = "https://velora.invalid";

export function getApplicationOrigin() {
  const configuredUrl = process.env.APP_URL;

  if (!configuredUrl) {
    throw new Error("APP_URL must be configured for authentication redirects.");
  }

  const url = new URL(configuredUrl);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("APP_URL must use http or https.");
  }

  return url.origin;
}

export function getSafeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/",
) {
  if (
    !candidate ||
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\")
  ) {
    return fallback;
  }

  try {
    const url = new URL(candidate, redirectBaseUrl);

    if (url.origin !== redirectBaseUrl) {
      return fallback;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
