import { NextResponse, type NextRequest } from "next/server";

import { getApplicationOrigin, getSafeRedirectPath } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";
import {
  createGmailOAuthState,
  GMAIL_OAUTH_COOKIE,
  getGmailAuthorizationUrl,
  sealGmailOAuthState,
} from "@/server/integrations/gmail/gmail-oauth";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (typeof userId !== "string") {
    return NextResponse.redirect(new URL("/login?next=/", request.url));
  }

  try {
    const state = createGmailOAuthState({
      next: getSafeRedirectPath(
        request.nextUrl.searchParams.get("next"),
        "/?integration=gmail",
      ),
      userId,
    });
    const response = NextResponse.redirect(
      getGmailAuthorizationUrl({
        origin: getApplicationOrigin(),
        state,
      }),
    );
    response.cookies.set({
      name: GMAIL_OAUTH_COOKIE,
      value: sealGmailOAuthState(state),
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/integrations/gmail",
      maxAge: 10 * 60,
    });
    return response;
  } catch {
    return NextResponse.redirect(
      new URL("/?integration=gmail&error=configuration", request.url),
    );
  }
}
