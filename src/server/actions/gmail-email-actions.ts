"use server";

import { revalidatePath } from "next/cache";

import {
  emailListSchema,
  emailMessageIdSchema,
  gmailSyncSchema,
  type EmailListInput,
} from "@/features/email/schemas";
import type { EmailListData, EmailMessage } from "@/features/email/types";
import { createClient } from "@/lib/supabase/server";
import { GmailEmailService } from "@/server/services/gmail-email-service";
import { GmailApiError } from "@/server/integrations/gmail/gmail-client";
import { GmailConnectionError } from "@/server/integrations/gmail/gmail-connection-core";
import { SupabaseRequestError } from "@/lib/supabase/errors";
import { findDemoEmail, listDemoEmails } from "@/server/demo/demo-emails";
import { isDemoModeEnabled } from "@/server/demo/demo-mode";

export type GmailSyncActionResult =
  | {
      emailCount: number;
      nextPageToken: string | null;
      success: true;
    }
  | {
      code:
        | "GMAIL_INVALID_REQUEST"
        | "GMAIL_NOT_CONNECTED"
        | "GMAIL_RECONNECT_REQUIRED"
        | "GMAIL_SYNC_FAILED";
      message: string;
      retryable: boolean;
      success: false;
    };

type GmailReadErrorCode =
  | "GMAIL_INVALID_REQUEST"
  | "GMAIL_SESSION_INVALID"
  | "GMAIL_MESSAGE_STORAGE_MISSING"
  | "GMAIL_READ_FAILED";

export type GmailListActionResult =
  | { data: EmailListData; success: true }
  | { code: GmailReadErrorCode; message: string; success: false };

export type GmailMessageActionResult =
  | { data: EmailMessage; success: true }
  | { code: GmailReadErrorCode; message: string; success: false };

export async function syncGmailEmailsAction(
  input: unknown,
): Promise<GmailSyncActionResult> {
  const parsed = gmailSyncSchema.safeParse(input);
  if (!parsed.success) {
    return {
      code: "GMAIL_INVALID_REQUEST",
      message: "That Gmail sync request is not valid.",
      retryable: false,
      success: false,
    };
  }

  try {
    const page = await new GmailEmailService(
      await createClient(),
    ).syncRecentEmails(parsed.data);
    revalidatePath("/");
    return {
      emailCount: page.emails.length,
      nextPageToken: page.nextPageToken,
      success: true,
    };
  } catch (error) {
    console.error("Gmail sync failed", {
      code:
        error instanceof GmailConnectionError
          ? error.code
          : error instanceof GmailApiError
            ? error.code
            : "unknown",
      kind: error instanceof Error ? error.name : "unknown",
    });

    if (error instanceof GmailConnectionError) {
      return error.code === "CONNECTION_REVOKED"
        ? {
            code: "GMAIL_RECONNECT_REQUIRED",
            message: "Gmail needs to be connected again before it can sync.",
            retryable: false,
            success: false,
          }
        : {
            code: "GMAIL_NOT_CONNECTED",
            message: "Connect Gmail before syncing email context.",
            retryable: false,
            success: false,
          };
    }

    return {
      code: "GMAIL_SYNC_FAILED",
      message:
        "Your Gmail connection is still intact. We could not retrieve new messages right now.",
      retryable: true,
      success: false,
    };
  }
}

function readActionError(error: unknown): Extract<
  GmailListActionResult,
  { success: false }
> {
  const message = error instanceof Error ? error.message : "";
  const code: GmailReadErrorCode = /jwt issued at future|invalid jwt|jwt expired|refresh token not found/i.test(
    message,
  )
    ? "GMAIL_SESSION_INVALID"
    : error instanceof SupabaseRequestError && error.code === "PGRST205"
      ? "GMAIL_MESSAGE_STORAGE_MISSING"
      : "GMAIL_READ_FAILED";

  console.error("Gmail workspace request failed", {
    code,
    kind: error instanceof Error ? error.name : "unknown",
    supabaseCode:
      error instanceof SupabaseRequestError ? (error.code ?? "unknown") : null,
    status: error instanceof SupabaseRequestError ? (error.status ?? null) : null,
  });

  if (code === "GMAIL_SESSION_INVALID") {
    return {
      code,
      message:
        "Your Velora session needs to be refreshed. Sign in again, then retry Gmail.",
      success: false,
    };
  }

  if (code === "GMAIL_MESSAGE_STORAGE_MISSING") {
    return {
      code,
      message:
        "Your Gmail connection is active, but its message storage is not deployed yet. Apply the Gmail email migration, then sync again.",
      success: false,
    };
  }

  return {
    code,
    message:
      "Your Gmail connection is active, but saved messages could not be loaded. Try again.",
    success: false,
  };
}

export async function listGmailEmailsAction(
  input: EmailListInput,
): Promise<GmailListActionResult> {
  const parsed = emailListSchema.safeParse(input);
  if (!parsed.success) {
    return {
      code: "GMAIL_INVALID_REQUEST",
      message: parsed.error.issues[0]?.message ?? "Invalid Gmail search.",
      success: false,
    };
  }

  try {
    return {
      data: await new GmailEmailService(await createClient()).listEmails(
        parsed.data,
      ),
      success: true,
    };
  } catch (error) {
    if (isDemoModeEnabled()) {
      console.warn("Gmail list fallback activated", {
        kind: error instanceof Error ? error.name : "unknown",
      });
      return { data: listDemoEmails(parsed.data), success: true };
    }
    return readActionError(error);
  }
}

export async function getGmailEmailAction(input: {
  id: string;
}): Promise<GmailMessageActionResult> {
  const parsed = emailMessageIdSchema.safeParse(input);
  if (!parsed.success) {
    return {
      code: "GMAIL_INVALID_REQUEST",
      message: parsed.error.issues[0]?.message ?? "Invalid email identifier.",
      success: false,
    };
  }

  try {
    return {
      data: await new GmailEmailService(await createClient()).getEmail(
        parsed.data.id,
      ),
      success: true,
    };
  } catch (error) {
    if (isDemoModeEnabled()) {
      const demoMessage = findDemoEmail(parsed.data.id);
      if (demoMessage) return { data: demoMessage, success: true };
    }
    return readActionError(error);
  }
}
