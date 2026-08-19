import "server-only";

import {
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import {
  isGmailTokenEncryptionConfigured,
  sealGmailCredential,
  unsealGmailCredential,
} from "./gmail-credentials.ts";
import type { GmailOAuthTokens } from "./types.ts";

const GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const OAUTH_STATE_TTL_MS = 10 * 60 * 1_000;

export const GMAIL_OAUTH_COOKIE = "velora_gmail_oauth";
export const GMAIL_REQUIRED_ENVIRONMENT_VARIABLES = [
  "GOOGLE_GMAIL_CLIENT_ID",
  "GOOGLE_GMAIL_CLIENT_SECRET",
  "INTEGRATION_TOKEN_ENCRYPTION_KEY",
] as const;

export class GmailOAuthError extends Error {
  readonly code:
    | "CONFIGURATION"
    | "EXCHANGE_FAILED"
    | "INVALID_STATE"
    | "TOKEN_REFRESH_FAILED";

  constructor(
    code:
      | "CONFIGURATION"
      | "EXCHANGE_FAILED"
      | "INVALID_STATE"
      | "TOKEN_REFRESH_FAILED",
    message: string,
  ) {
    super(message);
    this.name = "GmailOAuthError";
    this.code = code;
  }
}

export type GmailOAuthState = {
  codeVerifier: string;
  expiresAt: number;
  next: string;
  state: string;
  userId: string;
};

type GmailOAuthConfig = {
  clientId: string;
  clientSecret: string;
};

type GmailTokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
};

function config(): GmailOAuthConfig {
  const clientId = process.env.GOOGLE_GMAIL_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_GMAIL_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    throw new GmailOAuthError(
      "CONFIGURATION",
      "Gmail OAuth is not configured.",
    );
  }

  return { clientId, clientSecret };
}

function callbackUrl(origin: string) {
  return new URL("/api/integrations/gmail/callback", origin).toString();
}

function sha256Base64Url(value: string) {
  return createHash("sha256").update(value).digest("base64url");
}

function responseError(status: number) {
  return status === 400 || status === 401
    ? "TOKEN_REFRESH_FAILED"
    : "EXCHANGE_FAILED";
}

async function parseTokenResponse(
  response: Response,
  failureCode: GmailOAuthError["code"],
): Promise<GmailTokenResponse> {
  if (!response.ok) {
    throw new GmailOAuthError(failureCode, "Google could not authorize Gmail access.");
  }

  const payload = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
    scope?: string;
    token_type?: string;
  };

  if (!payload.access_token || !payload.expires_in) {
    throw new GmailOAuthError(failureCode, "Google returned incomplete Gmail credentials.");
  }

  return {
    access_token: payload.access_token,
    expires_in: payload.expires_in,
    refresh_token: payload.refresh_token,
    scope: payload.scope,
    token_type: payload.token_type,
  };
}

export function isGmailOAuthConfigured() {
  return getGmailConfigurationStatus().missingEnvironmentVariables.length === 0;
}

export function getGmailConfigurationStatus() {
  const missingEnvironmentVariables = GMAIL_REQUIRED_ENVIRONMENT_VARIABLES.filter(
    (name) => !process.env[name]?.trim(),
  );

  if (
    !missingEnvironmentVariables.includes("INTEGRATION_TOKEN_ENCRYPTION_KEY") &&
    !isGmailTokenEncryptionConfigured()
  ) {
    missingEnvironmentVariables.push("INTEGRATION_TOKEN_ENCRYPTION_KEY");
  }

  return {
    configured: missingEnvironmentVariables.length === 0,
    missingEnvironmentVariables,
  };
}

export function createGmailOAuthState(input: {
  next: string;
  userId: string;
}): GmailOAuthState {
  return {
    state: randomBytes(32).toString("base64url"),
    codeVerifier: randomBytes(48).toString("base64url"),
    next: input.next,
    userId: input.userId,
    expiresAt: Date.now() + OAUTH_STATE_TTL_MS,
  };
}

export function sealGmailOAuthState(state: GmailOAuthState) {
  return sealGmailCredential(JSON.stringify(state));
}

export function unsealGmailOAuthState(value: string): GmailOAuthState {
  try {
    const parsed = JSON.parse(unsealGmailCredential(value)) as GmailOAuthState;
    if (
      !parsed.state ||
      !parsed.codeVerifier ||
      !parsed.userId ||
      !parsed.next ||
      !Number.isFinite(parsed.expiresAt)
    ) {
      throw new Error("Invalid state");
    }

    return parsed;
  } catch {
    throw new GmailOAuthError("INVALID_STATE", "Gmail connection state is invalid.");
  }
}

export function validateGmailOAuthState(
  expected: GmailOAuthState,
  receivedState: string | null,
  userId: string,
) {
  const received = receivedState ? Buffer.from(receivedState) : Buffer.alloc(0);
  const expectedValue = Buffer.from(expected.state);

  return (
    expected.expiresAt >= Date.now() &&
    expected.userId === userId &&
    received.length === expectedValue.length &&
    timingSafeEqual(received, expectedValue)
  );
}

export function getGmailAuthorizationUrl(input: {
  origin: string;
  state: GmailOAuthState;
}) {
  const { clientId } = config();
  const url = new URL(GOOGLE_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl(input.origin),
    response_type: "code",
    scope: GMAIL_READONLY_SCOPE,
    access_type: "offline",
    include_granted_scopes: "true",
    prompt: "consent",
    state: input.state.state,
    code_challenge: sha256Base64Url(input.state.codeVerifier),
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

export async function exchangeGmailAuthorizationCode(input: {
  code: string;
  codeVerifier: string;
  origin: string;
}): Promise<GmailOAuthTokens> {
  const { clientId, clientSecret } = config();
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code: input.code,
      code_verifier: input.codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: callbackUrl(input.origin),
    }),
    cache: "no-store",
  });
  const payload = await parseTokenResponse(response, responseError(response.status));

  if (!payload.refresh_token) {
    throw new GmailOAuthError(
      "EXCHANGE_FAILED",
      "Google did not provide offline Gmail access.",
    );
  }

  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresAt: new Date(Date.now() + payload.expires_in * 1_000).toISOString(),
    scopes: payload.scope?.split(/\s+/).filter(Boolean) ?? [GMAIL_READONLY_SCOPE],
    tokenType: payload.token_type ?? "Bearer",
  };
}

export async function refreshGmailAccessToken(
  current: GmailOAuthTokens,
): Promise<GmailOAuthTokens> {
  const { clientId, clientSecret } = config();
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: current.refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const payload = await parseTokenResponse(response, "TOKEN_REFRESH_FAILED");

  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token ?? current.refreshToken,
    expiresAt: new Date(Date.now() + payload.expires_in * 1_000).toISOString(),
    scopes: payload.scope?.split(/\s+/).filter(Boolean) ?? current.scopes,
    tokenType: payload.token_type ?? current.tokenType,
  };
}
