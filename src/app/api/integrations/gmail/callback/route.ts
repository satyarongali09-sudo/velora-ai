import { NextResponse, type NextRequest } from "next/server";

import { getApplicationOrigin } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";
import { GmailClient } from "@/server/integrations/gmail/gmail-client";
import { sealGmailTokens } from "@/server/integrations/gmail/gmail-credentials";
import {
  exchangeGmailAuthorizationCode,
  GMAIL_OAUTH_COOKIE,
  unsealGmailOAuthState,
  validateGmailOAuthState,
} from "@/server/integrations/gmail/gmail-oauth";
import { ConnectionRepository } from "@/server/repositories/connection-repository";
import { GmailEmailService } from "@/server/services/gmail-email-service";

function redirect(request: NextRequest, path: string) {
  return NextResponse.redirect(new URL(path, request.url));
}

function integrationResultRedirect(
  request: NextRequest,
  next: string,
  outcome: "connected" | "sync" | "callback",
) {
  const url = new URL(next, request.url);
  url.searchParams.set("integration", "gmail");
  if (outcome === "connected") {
    url.searchParams.set("status", "connected");
  } else {
    url.searchParams.set("error", outcome);
  }
  return NextResponse.redirect(url);
}

function clearState(response: NextResponse) {
  response.cookies.set({
    name: GMAIL_OAUTH_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/integrations/gmail",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const stateCookie = request.cookies.get(GMAIL_OAUTH_COOKIE)?.value;
  const code = request.nextUrl.searchParams.get("code");
  const returnedState = request.nextUrl.searchParams.get("state");
  const providerError = request.nextUrl.searchParams.get("error");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!stateCookie || !code || providerError || typeof userId !== "string") {
    return clearState(redirect(request, "/?integration=gmail&error=callback"));
  }

  try {
    const state = unsealGmailOAuthState(stateCookie);
    if (!validateGmailOAuthState(state, returnedState, userId)) {
      return clearState(redirect(request, "/?integration=gmail&error=callback"));
    }

    const tokens = await exchangeGmailAuthorizationCode({
      code,
      codeVerifier: state.codeVerifier,
      origin: getApplicationOrigin(),
    });
    const gmail = new GmailClient();
    const profile = await gmail.getConnectionProfile(tokens.accessToken);
    await new ConnectionRepository(supabase).upsertGmailForUser({
      credentialReference: sealGmailTokens(tokens),
      emailAddress: profile.emailAddress,
      historyId: profile.historyId,
      scopes: tokens.scopes,
      userId,
    });

    try {
      await new GmailEmailService(supabase, gmail).syncRecentEmailsForUser(
        userId,
      );
    } catch {
      return clearState(
        integrationResultRedirect(request, state.next, "sync"),
      );
    }

    return clearState(
      integrationResultRedirect(request, state.next, "connected"),
    );
  } catch {
    return clearState(redirect(request, "/?integration=gmail&error=callback"));
  }
}
