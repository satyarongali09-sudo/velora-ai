import assert from "node:assert/strict";
import test from "node:test";

import { GmailApiError, GmailClient } from "./gmail-client.ts";
import {
  GmailConnectionError,
  requireActiveGmailConnection,
} from "./gmail-connection-core.ts";
import { normalizeGmailMessage } from "./gmail-email-normalizer.ts";
import {
  createGmailOAuthState,
  getGmailConfigurationStatus,
  getGmailAuthorizationUrl,
  validateGmailOAuthState,
} from "./gmail-oauth.ts";
import { parseEmailSearchQuery } from "./gmail-email-search.ts";

function gmailMessage(id: string) {
  return {
    id,
    threadId: "thread-1",
    internalDate: "1786550400000",
    labelIds: ["INBOX", "UNREAD", "IMPORTANT", "CATEGORY_PRIMARY"],
    snippet: "Your project update is ready.",
    payload: {
      headers: [
        { name: "From", value: "Updates <updates@example.com>" },
        { name: "To", value: "Sai <sai@example.com>" },
        { name: "Cc", value: "Team <team@example.com>" },
        { name: "Subject", value: "Project update" },
      ],
      parts: [
        {
          mimeType: "text/plain",
          body: {
            data: Buffer.from("The project review is tomorrow.").toString(
              "base64url",
            ),
          },
        },
        {
          filename: "agenda.pdf",
          mimeType: "application/pdf",
          body: { attachmentId: "attachment-1", size: 128 },
        },
      ],
    },
  };
}

test("reports a not-connected Gmail state without fabricating email data", () => {
  assert.throws(
    () =>
      requireActiveGmailConnection({
        credentialReference: null,
        status: "active",
      }),
    (error: unknown) =>
      error instanceof GmailConnectionError && error.code === "NOT_CONNECTED",
  );
});

test("accepts an active Gmail connection only with an opaque credential reference", () => {
  assert.equal(
    requireActiveGmailConnection({
      credentialReference: "v1.encrypted-token-envelope",
      status: "active",
    }),
    "v1.encrypted-token-envelope",
  );
});

test("reports missing Gmail configuration without disclosing values", () => {
  const previousClientId = process.env.GOOGLE_GMAIL_CLIENT_ID;
  const previousClientSecret = process.env.GOOGLE_GMAIL_CLIENT_SECRET;
  const previousEncryptionKey = process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY;
  delete process.env.GOOGLE_GMAIL_CLIENT_ID;
  delete process.env.GOOGLE_GMAIL_CLIENT_SECRET;
  delete process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY;

  try {
    assert.deepEqual(getGmailConfigurationStatus(), {
      configured: false,
      missingEnvironmentVariables: [
        "GOOGLE_GMAIL_CLIENT_ID",
        "GOOGLE_GMAIL_CLIENT_SECRET",
        "INTEGRATION_TOKEN_ENCRYPTION_KEY",
      ],
    });
  } finally {
    if (previousClientId === undefined)
      delete process.env.GOOGLE_GMAIL_CLIENT_ID;
    else process.env.GOOGLE_GMAIL_CLIENT_ID = previousClientId;
    if (previousClientSecret === undefined)
      delete process.env.GOOGLE_GMAIL_CLIENT_SECRET;
    else process.env.GOOGLE_GMAIL_CLIENT_SECRET = previousClientSecret;
    if (previousEncryptionKey === undefined)
      delete process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY;
    else process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY = previousEncryptionKey;
  }
});

test("creates a user-bound Gmail OAuth connection state with PKCE", () => {
  const previousClientId = process.env.GOOGLE_GMAIL_CLIENT_ID;
  const previousClientSecret = process.env.GOOGLE_GMAIL_CLIENT_SECRET;
  process.env.GOOGLE_GMAIL_CLIENT_ID = "gmail-client-id";
  process.env.GOOGLE_GMAIL_CLIENT_SECRET = "gmail-client-secret";

  try {
    const state = createGmailOAuthState({ next: "/", userId: "user-1" });
    const url = new URL(
      getGmailAuthorizationUrl({ origin: "http://localhost:3000", state }),
    );

    assert.equal(validateGmailOAuthState(state, state.state, "user-1"), true);
    assert.equal(url.searchParams.get("access_type"), "offline");
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(
      url.searchParams.get("scope"),
      "https://www.googleapis.com/auth/gmail.readonly",
    );
  } finally {
    if (previousClientId === undefined)
      delete process.env.GOOGLE_GMAIL_CLIENT_ID;
    else process.env.GOOGLE_GMAIL_CLIENT_ID = previousClientId;
    if (previousClientSecret === undefined)
      delete process.env.GOOGLE_GMAIL_CLIENT_SECRET;
    else process.env.GOOGLE_GMAIL_CLIENT_SECRET = previousClientSecret;
  }
});

test("normalizes Gmail metadata, permitted text, labels, and attachment metadata", () => {
  const normalized = normalizeGmailMessage(gmailMessage("message-1"));

  assert.deepEqual(normalized, {
    id: "message-1",
    threadId: "thread-1",
    sender: "Updates <updates@example.com>",
    recipients: ["Sai <sai@example.com>", "Team <team@example.com>"],
    subject: "Project update",
    receivedAt: "2026-08-12T16:00:00.000Z",
    snippet: "Your project update is ready.",
    bodyText: "The project review is tomorrow.",
    labels: ["INBOX", "UNREAD", "IMPORTANT", "CATEGORY_PRIMARY"],
    categories: ["CATEGORY_PRIMARY"],
    attachments: [
      {
        attachmentId: "attachment-1",
        filename: "agenda.pdf",
        mimeType: "application/pdf",
        size: 128,
      },
    ],
    provider: "gmail",
    importance: "high",
    status: "unread",
  });
});

test("translates common Gmail searches into bounded safe filters", () => {
  const lastWeek = parseEmailSearchQuery(
    "unread important emails from GITAM about assignment last week",
    new Date("2026-08-19T12:00:00.000Z"),
  );

  assert.deepEqual(lastWeek, {
    sender: "gitam",
    terms: ["assignment"],
    unread: true,
    important: true,
    receivedAfter: "2026-08-12T12:00:00.000Z",
    receivedBefore: "2026-08-19T12:00:00.000Z",
  });
});

test("recognizes a same-day Gmail search without creating unsafe query fragments", () => {
  const today = parseEmailSearchQuery(
    "meeting emails today",
    new Date("2026-08-19T12:00:00.000Z"),
  );

  assert.deepEqual(today, {
    sender: null,
    terms: ["meeting"],
    unread: false,
    important: false,
    receivedAfter: "2026-08-19T00:00:00.000Z",
    receivedBefore: "2026-08-20T00:00:00.000Z",
  });
});

test("retrieves one bounded Gmail page and preserves the next-page token", async () => {
  const previousFetch = globalThis.fetch;
  const requestedUrls: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes("/messages?")) {
      return new Response(
        JSON.stringify({
          messages: [{ id: "message-1" }],
          nextPageToken: "next-page",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify(gmailMessage("message-1")), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const page = await new GmailClient().listRecentEmails("access-token", {
      pageSize: 100,
      pageToken: "prior-page",
    });

    assert.equal(page.emails.length, 1);
    assert.equal(page.nextPageToken, "next-page");
    assert.match(requestedUrls[0] ?? "", /maxResults=25/);
    assert.match(requestedUrls[0] ?? "", /pageToken=prior-page/);
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("handles a token failure as a controlled Gmail error", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, { status: 401 });

  try {
    await assert.rejects(
      new GmailClient().listRecentEmails("expired-token"),
      (error: unknown) =>
        error instanceof GmailApiError && error.code === "TOKEN_INVALID",
    );
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("requires reauthorization for a revoked Gmail connection", () => {
  assert.throws(
    () =>
      requireActiveGmailConnection({
        credentialReference: "v1.old-token-envelope",
        status: "revoked",
      }),
    (error: unknown) =>
      error instanceof GmailConnectionError &&
      error.code === "CONNECTION_REVOKED",
  );
});
