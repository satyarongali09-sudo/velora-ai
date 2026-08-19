import type { Database, Json } from "@/types/supabase";

export type EmailMessage = Omit<
  Database["public"]["Tables"]["email_messages"]["Row"],
  "connection_id" | "user_id"
> & { data_source?: "demo" | "live" };

export type EmailAttachment = {
  filename: string;
  mimeType: string;
  size: number | null;
};

export type EmailListFilter =
  | "all"
  | "important"
  | "needs_reply"
  | "recent"
  | "unread";

export type EmailListData = {
  hasNextPage: boolean;
  messages: EmailMessage[];
  page: number;
  pageSize: number;
  source: "demo" | "live";
  totalCount: number;
};

export function stringArray(value: Json): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function emailAttachments(value: Json): EmailAttachment[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const attachment = item as Record<string, Json | undefined>;
    const filename = attachment.filename;
    const mimeType = attachment.mimeType;
    const size = attachment.size;

    if (typeof filename !== "string" || typeof mimeType !== "string") return [];

    return [
      {
        filename,
        mimeType,
        size: typeof size === "number" ? size : null,
      },
    ];
  });
}
