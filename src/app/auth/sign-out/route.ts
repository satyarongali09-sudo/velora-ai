import { NextResponse, type NextRequest } from "next/server";

import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig()) {
    return NextResponse.redirect(new URL("/login", request.url), {
      status: 303,
    });
  }

  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Signing out should never strand a user on a protected route.
  }

  return NextResponse.redirect(new URL("/login", request.url), {
    status: 303,
  });
}
