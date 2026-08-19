const EMAIL_QUERY_STOP_WORDS = new Set([
  "about",
  "anything",
  "did",
  "email",
  "emails",
  "find",
  "from",
  "get",
  "gmail",
  "have",
  "important",
  "inbox",
  "mentioned",
  "message",
  "messages",
  "mine",
  "my",
  "receive",
  "received",
  "show",
  "sender",
  "summarize",
  "subject",
  "that",
  "the",
  "them",
  "there",
  "this",
  "titled",
  "today",
  "use",
  "what",
  "yesterday",
  "you",
]);

export type EmailSearchFilters = {
  receivedAfter: string | null;
  receivedBefore: string | null;
  sender: string | null;
  terms: string[];
  unread: boolean;
  important: boolean;
};

function meaningfulSearchTerms(value: string) {
  return [
    ...new Set(value.toLocaleLowerCase().match(/[a-z0-9@._+-]{3,}/g) ?? []),
  ]
    .filter((term) => !EMAIL_QUERY_STOP_WORDS.has(term))
    .slice(0, 6);
}

function utcDayRange(now: Date, offsetDays = 0) {
  const start = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + offsetDays,
    ),
  );
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);

  return { after: start.toISOString(), before: end.toISOString() };
}

/**
 * Converts a small, explicit vocabulary into database filters. All remaining
 * words are reduced to safe search terms before they reach PostgREST's .or().
 */
export function parseEmailSearchQuery(
  value: string,
  now = new Date(),
): EmailSearchFilters {
  const normalized = value.toLocaleLowerCase().trim();
  const senderMatch = normalized.match(/\bfrom\s+([a-z0-9@._+-]{2,})/i);
  const sender = senderMatch?.[1] ?? null;
  const isLastWeek = /\blast\s+week\b/i.test(normalized);
  const isYesterday = /\byesterday\b/i.test(normalized);
  const isToday = /\btoday\b/i.test(normalized);
  const range = isLastWeek
    ? {
        after: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1_000).toISOString(),
        before: now.toISOString(),
      }
    : isYesterday
      ? utcDayRange(now, -1)
      : isToday
        ? utcDayRange(now)
        : null;
  const terms = meaningfulSearchTerms(
    normalized
      .replace(/\bfrom\s+[a-z0-9@._+-]{2,}/gi, " ")
      .replace(
        /\blast\s+week\b|\byesterday\b|\btoday\b|\bunread\b|\bimportant\b/gi,
        " ",
      ),
  );

  return {
    receivedAfter: range?.after ?? null,
    receivedBefore: range?.before ?? null,
    sender,
    terms,
    unread: /\bunread\b/i.test(normalized),
    important: /\bimportant\b/i.test(normalized),
  };
}
