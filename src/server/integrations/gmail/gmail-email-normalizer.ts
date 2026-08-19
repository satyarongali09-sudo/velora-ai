import type {
  GmailAttachmentMetadata,
  GmailRawHeader,
  GmailRawMessage,
  GmailRawPart,
  NormalizedEmail,
} from "./types.ts";

const MAX_BODY_CHARACTERS = 4_000;
const MAX_SNIPPET_CHARACTERS = 1_000;

function clip(value: string, maximum: number) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > maximum
    ? `${normalized.slice(0, maximum - 3).trimEnd()}...`
    : normalized;
}

function headerValue(headers: GmailRawHeader[] | undefined, name: string) {
  return (
    headers?.find((header) => header.name?.toLocaleLowerCase() === name)?.value ??
    ""
  );
}

function mailboxList(value: string) {
  return value
    .split(/,(?=(?:(?:[^\"]*\"){2})*[^\"]*$)/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function decodeBase64Url(value: string) {
  try {
    return Buffer.from(value, "base64url").toString("utf8");
  } catch {
    return "";
  }
}

function collectParts(part: GmailRawPart | undefined): GmailRawPart[] {
  if (!part) return [];
  return [part, ...(part.parts?.flatMap((child) => collectParts(child)) ?? [])];
}

function bodyText(part: GmailRawPart | undefined) {
  const textPart = collectParts(part).find(
    (candidate) =>
      candidate.mimeType?.toLocaleLowerCase().startsWith("text/plain") &&
      candidate.body?.data,
  );
  const value = textPart?.body?.data ? decodeBase64Url(textPart.body.data) : "";
  return value ? clip(value, MAX_BODY_CHARACTERS) : null;
}

function attachments(part: GmailRawPart | undefined): GmailAttachmentMetadata[] {
  return collectParts(part)
    .filter((candidate) => Boolean(candidate.filename))
    .slice(0, 20)
    .map((candidate) => ({
      attachmentId: candidate.body?.attachmentId ?? null,
      filename: candidate.filename ?? "attachment",
      mimeType: candidate.mimeType ?? "application/octet-stream",
      size: candidate.body?.size ?? null,
    }));
}

function receivedAt(message: GmailRawMessage) {
  const internalDate = Number(message.internalDate);
  if (Number.isFinite(internalDate) && internalDate > 0) {
    return new Date(internalDate).toISOString();
  }

  const dateHeader = headerValue(message.payload?.headers, "date");
  const parsedDate = Date.parse(dateHeader);
  return Number.isNaN(parsedDate) ? null : new Date(parsedDate).toISOString();
}

export function normalizeGmailMessage(message: GmailRawMessage): NormalizedEmail {
  if (!message.id?.trim()) {
    throw new Error("Gmail returned a message without an identifier.");
  }

  const labels = message.labelIds ?? [];
  const recipients = [
    ...mailboxList(headerValue(message.payload?.headers, "to")),
    ...mailboxList(headerValue(message.payload?.headers, "cc")),
  ];

  return {
    id: message.id,
    threadId: message.threadId?.trim() || null,
    sender: headerValue(message.payload?.headers, "from"),
    recipients: [...new Set(recipients)],
    subject: headerValue(message.payload?.headers, "subject"),
    receivedAt: receivedAt(message),
    snippet: message.snippet ? clip(message.snippet, MAX_SNIPPET_CHARACTERS) : null,
    bodyText: bodyText(message.payload),
    labels,
    categories: labels.filter((label) => label.startsWith("CATEGORY_")),
    attachments: attachments(message.payload),
    provider: "gmail",
    importance: labels.includes("IMPORTANT") || labels.includes("STARRED") ? "high" : "normal",
    status: labels.includes("UNREAD") ? "unread" : "read",
  };
}
