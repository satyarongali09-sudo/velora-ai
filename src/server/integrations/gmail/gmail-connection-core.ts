import type { GmailOAuthTokens } from "./types.ts";

export class GmailConnectionError extends Error {
  readonly code: "CONNECTION_REVOKED" | "NOT_CONNECTED";

  constructor(code: "CONNECTION_REVOKED" | "NOT_CONNECTED", message: string) {
    super(message);
    this.name = "GmailConnectionError";
    this.code = code;
  }
}

export function requireGmailConnection(
  credentialReference: string | null | undefined,
) {
  if (!credentialReference) {
    throw new GmailConnectionError(
      "NOT_CONNECTED",
      "Connect Gmail before syncing email context.",
    );
  }

  return credentialReference;
}

export function requireActiveGmailConnection(input: {
  credentialReference: string | null | undefined;
  status: string;
}) {
  if (input.status === "revoked") {
    throw new GmailConnectionError(
      "CONNECTION_REVOKED",
      "Gmail authorization needs to be connected again.",
    );
  }

  if (input.status !== "active") {
    throw new GmailConnectionError(
      "NOT_CONNECTED",
      "Connect Gmail before syncing email context.",
    );
  }

  return requireGmailConnection(input.credentialReference);
}

export function tokensNeedRefresh(tokens: GmailOAuthTokens, now = new Date()) {
  return new Date(tokens.expiresAt).getTime() <= now.getTime() + 60_000;
}
