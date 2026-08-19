export type GmailOAuthTokens = {
  accessToken: string;
  expiresAt: string;
  refreshToken: string;
  scopes: string[];
  tokenType: string;
};

export type GmailConnectionProfile = {
  emailAddress: string;
  historyId: string | null;
};

export type GmailAttachmentMetadata = {
  attachmentId: string | null;
  filename: string;
  mimeType: string;
  size: number | null;
};

export type NormalizedEmail = {
  attachments: GmailAttachmentMetadata[];
  bodyText: string | null;
  categories: string[];
  id: string;
  importance: "high" | "low" | "normal";
  labels: string[];
  provider: "gmail";
  recipients: string[];
  receivedAt: string | null;
  sender: string;
  snippet: string | null;
  status: "read" | "unread";
  subject: string;
  threadId: string | null;
};

export type GmailEmailPage = {
  emails: NormalizedEmail[];
  nextPageToken: string | null;
};

export type GmailSyncInput = {
  pageSize?: number;
  pageToken?: string;
  query?: string;
};

export type GmailRawHeader = {
  name?: string;
  value?: string;
};

export type GmailRawPart = {
  body?: { attachmentId?: string; data?: string; size?: number };
  filename?: string;
  headers?: GmailRawHeader[];
  mimeType?: string;
  parts?: GmailRawPart[];
};

export type GmailRawMessage = {
  id?: string;
  internalDate?: string;
  labelIds?: string[];
  payload?: GmailRawPart;
  snippet?: string;
  threadId?: string;
};
