import "server-only";

import type { EmailListInput } from "../../features/email/schemas.ts";
import type { EmailListData, EmailMessage } from "../../features/email/types.ts";
import { parseEmailSearchQuery } from "../integrations/gmail/gmail-email-search.ts";

function timestamp(daysAgo: number, hour: number, minute = 0) {
  const value = new Date();
  value.setHours(hour, minute, 0, 0);
  value.setDate(value.getDate() - daysAgo);
  return value.toISOString();
}

function demoMessage(
  sequence: number,
  input: {
    body: string;
    categories?: string[];
    daysAgo: number;
    hour: number;
    importance?: "high" | "normal";
    sender: string;
    status?: "read" | "unread";
    subject: string;
  },
): EmailMessage {
  const receivedAt = timestamp(input.daysAgo, input.hour);

  return {
    id: `10000000-0000-4000-8000-${String(sequence).padStart(12, "0")}`,
    provider: "gmail",
    provider_message_id: `demo-message-${sequence}`,
    provider_thread_id: `demo-thread-${sequence}`,
    sender: input.sender,
    recipients: ["sai@velora.demo"],
    subject: input.subject,
    received_at: receivedAt,
    snippet: input.body.slice(0, 180),
    body_text: input.body,
    labels: ["INBOX", input.status === "unread" ? "UNREAD" : "READ"],
    categories: input.categories ?? [],
    attachments: [],
    importance: input.importance ?? "normal",
    status: input.status ?? "read",
    created_at: receivedAt,
    updated_at: receivedAt,
    deleted_at: null,
    data_source: "demo",
  };
}

export function getDemoEmails(): EmailMessage[] {
  return [
    demoMessage(1, {
      sender: "Dr. Meera Rao <meera.rao@gitam.edu>",
      subject: "Java assignment submission reminder",
      body: "Your Java assignment is due tomorrow at 6:00 PM. Please include the source code and a short design note in the submission portal.",
      daysAgo: 0,
      hour: 8,
      importance: "high",
      status: "unread",
      categories: ["ACADEMIC", "NEEDS_REPLY"],
    }),
    demoMessage(2, {
      sender: "Arjun Mehta <arjun@northstar.design>",
      subject: "Project review moved to Thursday",
      body: "The product review has moved to Thursday at 3:00 PM. Can you confirm that the updated prototype will be ready before the call?",
      daysAgo: 0,
      hour: 10,
      importance: "high",
      status: "unread",
      categories: ["PROJECT", "NEEDS_REPLY"],
    }),
    demoMessage(3, {
      sender: "GITAM Career Services <careers@gitam.edu>",
      subject: "Internship briefing this Friday",
      body: "The internship briefing starts Friday at 11:00 AM in Seminar Hall B. Bring your student ID and an updated resume.",
      daysAgo: 0,
      hour: 12,
      importance: "high",
      status: "unread",
      categories: ["ACADEMIC"],
    }),
    demoMessage(4, {
      sender: "Priya Nair <priya@northstar.design>",
      subject: "Feedback on the Velora navigation",
      body: "The navigation hierarchy feels much clearer. I left three small comments on mobile spacing and the command menu focus state.",
      daysAgo: 1,
      hour: 18,
      status: "unread",
      categories: ["PROJECT"],
    }),
    demoMessage(5, {
      sender: "Google Calendar <calendar-notification@google.com>",
      subject: "Reminder: Weekly planning",
      body: "Weekly planning begins tomorrow at 9:00 AM. This reminder was created from your calendar.",
      daysAgo: 1,
      hour: 9,
      categories: ["CALENDAR"],
    }),
    demoMessage(6, {
      sender: "Figma <notifications@figma.com>",
      subject: "5 new comments in Velora MVP",
      body: "There are five new comments in the Velora MVP design file, including feedback on the Today and Gmail workspaces.",
      daysAgo: 2,
      hour: 16,
      status: "unread",
      categories: ["PROJECT"],
    }),
    demoMessage(7, {
      sender: "Ananya Singh <ananya@example.com>",
      subject: "Dinner plan for Saturday",
      body: "Are you free for dinner on Saturday around 7:30 PM? Let me know and I will reserve a table.",
      daysAgo: 2,
      hour: 20,
      status: "unread",
      categories: ["PERSONAL", "NEEDS_REPLY"],
    }),
    demoMessage(8, {
      sender: "GitHub <noreply@github.com>",
      subject: "Security update for one dependency",
      body: "A dependency used by one of your repositories has a new security update available. Review the advisory before upgrading.",
      daysAgo: 3,
      hour: 7,
      importance: "high",
      categories: ["DEVELOPMENT"],
    }),
    demoMessage(9, {
      sender: "Notion <team@notion.so>",
      subject: "Your weekly workspace digest",
      body: "This week you created four pages, updated twelve items, and mentioned three teammates across your workspace.",
      daysAgo: 3,
      hour: 11,
      categories: ["PRODUCTIVITY"],
    }),
    demoMessage(10, {
      sender: "Campus Library <library@gitam.edu>",
      subject: "Book due in three days",
      body: "Clean Code is due in three days. Renew it online if you need more time.",
      daysAgo: 4,
      hour: 14,
      categories: ["ACADEMIC"],
    }),
    demoMessage(11, {
      sender: "Spotify <no-reply@spotify.com>",
      subject: "Your Discover Weekly is ready",
      body: "A new Discover Weekly playlist is ready with music selected from your recent listening.",
      daysAgo: 4,
      hour: 6,
      categories: ["PERSONAL"],
    }),
    demoMessage(12, {
      sender: "Rohan Kapoor <rohan@example.com>",
      subject: "Slides for tomorrow's presentation",
      body: "I added the final research slide. Please review the conclusion and send any edits before 8:00 PM.",
      daysAgo: 5,
      hour: 17,
      importance: "high",
      categories: ["PROJECT", "NEEDS_REPLY"],
    }),
    demoMessage(13, {
      sender: "Netflix <info@account.netflix.com>",
      subject: "Your monthly membership receipt",
      body: "Your monthly membership payment was processed successfully. You can view the receipt in your account.",
      daysAgo: 6,
      hour: 9,
      categories: ["FINANCE"],
    }),
    demoMessage(14, {
      sender: "Wellness Center <wellness@gitam.edu>",
      subject: "Yoga session registration confirmed",
      body: "Your registration for the Wednesday evening yoga session is confirmed. Please arrive ten minutes early.",
      daysAgo: 6,
      hour: 13,
      categories: ["HEALTH"],
    }),
    demoMessage(15, {
      sender: "Vercel <notifications@vercel.com>",
      subject: "Velora preview deployment is ready",
      body: "The latest Velora preview deployment completed successfully and is ready for review.",
      daysAgo: 7,
      hour: 15,
      categories: ["DEVELOPMENT"],
    }),
  ].sort((a, b) =>
    (b.received_at ?? "").localeCompare(a.received_at ?? ""),
  );
}

function includesTerms(message: EmailMessage, terms: readonly string[]) {
  const searchable = [
    message.sender,
    message.subject,
    message.snippet,
    message.body_text,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return terms.every((term) => searchable.includes(term));
}

export function listDemoEmails(input: EmailListInput): EmailListData {
  const search = parseEmailSearchQuery(input.query);
  const messages = getDemoEmails().filter((message) => {
    if (input.filter === "unread" && message.status !== "unread") return false;
    if (input.filter === "important" && message.importance !== "high") return false;
    if (
      input.filter === "needs_reply" &&
      !Array.isArray(message.categories)
    ) {
      return false;
    }
    if (
      input.filter === "needs_reply" &&
      !(message.categories as unknown[]).includes("NEEDS_REPLY")
    ) {
      return false;
    }
    if (search.unread && message.status !== "unread") return false;
    if (search.important && message.importance !== "high") return false;
    if (search.sender && !message.sender?.toLowerCase().includes(search.sender)) {
      return false;
    }
    if (search.receivedAfter && (message.received_at ?? "") < search.receivedAfter) {
      return false;
    }
    if (search.receivedBefore && (message.received_at ?? "") >= search.receivedBefore) {
      return false;
    }
    return includesTerms(message, search.terms);
  });
  const start = input.page * input.pageSize;
  const pageMessages = messages.slice(start, start + input.pageSize);

  return {
    source: "demo",
    messages: pageMessages,
    totalCount: messages.length,
    page: input.page,
    pageSize: input.pageSize,
    hasNextPage: start + pageMessages.length < messages.length,
  };
}

export function findDemoEmail(id: string) {
  return getDemoEmails().find((message) => message.id === id) ?? null;
}
