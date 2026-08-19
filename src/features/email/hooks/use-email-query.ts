"use client";

import { useQuery } from "@tanstack/react-query";

import type { EmailListInput } from "@/features/email/schemas";
import type { EmailListData } from "@/features/email/types";
import { listGmailEmailsAction } from "@/server/actions/gmail-email-actions";

export function getEmailQueryKey(userId: string, input: EmailListInput) {
  return ["gmail-emails", userId, input] as const;
}

export function useEmailQuery(
  userId: string,
  input: EmailListInput,
  options?: { enabled?: boolean },
) {
  return useQuery<EmailListData, Error>({
    queryKey: getEmailQueryKey(userId, input),
    queryFn: async () => {
      const result = await listGmailEmailsAction(input);
      if (!result.success) {
        const error = new Error(result.message);
        error.name = result.code;
        throw error;
      }

      if (!Array.isArray(result.data.messages)) {
        throw new Error("Gmail returned an invalid message list. Try again.");
      }

      return result.data;
    },
    enabled: options?.enabled ?? true,
    staleTime: 15_000,
  });
}
