import "server-only";

import { normalizeGmailMessage } from "./gmail-email-normalizer.ts";
import {
  refreshGmailAccessToken,
} from "./gmail-oauth.ts";
import type {
  GmailConnectionProfile,
  GmailEmailPage,
  GmailOAuthTokens,
  GmailRawMessage,
  GmailSyncInput,
} from "./types.ts";

const GMAIL_API_BASE_URL = "https://gmail.googleapis.com/gmail/v1/users/me";
const DEFAULT_QUERY = "newer_than:30d -in:spam -in:trash";
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 25;

export class GmailApiError extends Error {
  readonly code: "REQUEST_FAILED" | "TOKEN_INVALID";

  constructor(code: "REQUEST_FAILED" | "TOKEN_INVALID", message: string) {
    super(message);
    this.name = "GmailApiError";
    this.code = code;
  }
}

type GmailMessageListResponse = {
  messages?: Array<{ id?: string }>;
  nextPageToken?: string;
};

function pageSize(value: number | undefined) {
  if (!value) return DEFAULT_PAGE_SIZE;
  return Math.min(Math.max(Math.floor(value), 1), MAX_PAGE_SIZE);
}

async function readJson<T>(response: Response): Promise<T> {
  if (response.status === 401) {
    throw new GmailApiError("TOKEN_INVALID", "Gmail authorization has expired.");
  }
  if (!response.ok) {
    throw new GmailApiError("REQUEST_FAILED", "Gmail could not be read right now.");
  }

  return response.json() as Promise<T>;
}

export class GmailClient {
  async getConnectionProfile(accessToken: string): Promise<GmailConnectionProfile> {
    const response = await fetch(`${GMAIL_API_BASE_URL}/profile`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    const profile = await readJson<{
      emailAddress?: string;
      historyId?: string;
    }>(response);

    if (!profile.emailAddress?.trim()) {
      throw new GmailApiError("REQUEST_FAILED", "Gmail did not return an account address.");
    }

    return {
      emailAddress: profile.emailAddress,
      historyId: profile.historyId ?? null,
    };
  }

  async listRecentEmails(
    accessToken: string,
    input: GmailSyncInput = {},
  ): Promise<GmailEmailPage> {
    const query = new URLSearchParams({
      maxResults: String(pageSize(input.pageSize)),
      q: input.query?.trim() || DEFAULT_QUERY,
    });
    if (input.pageToken?.trim()) query.set("pageToken", input.pageToken.trim());

    const listResponse = await fetch(
      `${GMAIL_API_BASE_URL}/messages?${query.toString()}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      },
    );
    const listed = await readJson<GmailMessageListResponse>(listResponse);
    const messages = listed.messages ?? [];

    const fullMessages = await Promise.all(
      messages
        .map((message) => message.id?.trim())
        .filter((id): id is string => Boolean(id))
        .map(async (id) => {
          const response = await fetch(
            `${GMAIL_API_BASE_URL}/messages/${encodeURIComponent(id)}?format=full`,
            {
              headers: { Authorization: `Bearer ${accessToken}` },
              cache: "no-store",
            },
          );
          return readJson<GmailRawMessage>(response);
        }),
    );

    return {
      emails: fullMessages.map(normalizeGmailMessage),
      nextPageToken: listed.nextPageToken ?? null,
    };
  }

  async refreshTokens(tokens: GmailOAuthTokens) {
    return refreshGmailAccessToken(tokens);
  }

  async revoke(refreshToken: string) {
    const response = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: refreshToken }),
      cache: "no-store",
    });

    if (!response.ok && response.status !== 400) {
      throw new GmailApiError("REQUEST_FAILED", "Google could not revoke Gmail access.");
    }
  }
}
