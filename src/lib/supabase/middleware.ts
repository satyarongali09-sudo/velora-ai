import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseConfig, hasSupabaseConfig } from "@/lib/supabase/config";

const publicRoutes = [
  "/mcqueen",
  "/login",
  "/sign-up",
  "/signup",
  "/forgot-password",
  "/auth/callback",
];

const authBypassRoutes = ["/mcqueen"];

function isPublicRoute(pathname: string) {
  return publicRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

function isAuthBypassRoute(pathname: string) {
  return authBypassRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

function copyResponseCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  return target;
}

function isInvalidSessionError(error: unknown) {
  return (
    error instanceof Error &&
    /jwt issued at future|invalid jwt|jwt expired|refresh token not found/i.test(
      error.message,
    )
  );
}

function clearSupabaseAuthCookies(request: NextRequest, response: NextResponse) {
  request.cookies
    .getAll()
    .filter((cookie) => /^sb-.*-auth-token(?:\.\d+)?$/.test(cookie.name))
    .forEach((cookie) => {
      response.cookies.set({
        name: cookie.name,
        value: "",
        maxAge: 0,
        path: "/",
      });
    });

  return response;
}

function redirectToLogin(
  request: NextRequest,
  response: NextResponse,
  error?: "configuration" | "session",
) {
  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = "/login";
  redirectUrl.search = "";
  redirectUrl.searchParams.set("next", request.nextUrl.pathname);

  if (error) {
    redirectUrl.searchParams.set("error", error);
  }

  return copyResponseCookies(response, NextResponse.redirect(redirectUrl));
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;
  const publicRoute = isPublicRoute(pathname);

  if (isAuthBypassRoute(pathname)) {
    return response;
  }

  if (!hasSupabaseConfig()) {
    return publicRoute
      ? response
      : redirectToLogin(request, response, "configuration");
  }

  const { url, publishableKey } = getSupabaseConfig();
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  let claims;

  try {
    const { data, error } = await supabase.auth.getClaims();
    if (error && isInvalidSessionError(error)) {
      return publicRoute
        ? clearSupabaseAuthCookies(request, response)
        : redirectToLogin(
            request,
            clearSupabaseAuthCookies(request, response),
            "session",
          );
    }
    claims = error ? null : (data?.claims ?? null);
  } catch (error) {
    if (isInvalidSessionError(error)) {
      return publicRoute
        ? clearSupabaseAuthCookies(request, response)
        : redirectToLogin(
            request,
            clearSupabaseAuthCookies(request, response),
            "session",
          );
    }
    return publicRoute
      ? response
      : redirectToLogin(request, response, "session");
  }

  if (!claims?.sub && !publicRoute) {
    return redirectToLogin(request, response, "session");
  }

  if (claims?.sub && publicRoute && pathname !== "/auth/callback") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    redirectUrl.search = "";
    return copyResponseCookies(response, NextResponse.redirect(redirectUrl));
  }

  return response;
}
