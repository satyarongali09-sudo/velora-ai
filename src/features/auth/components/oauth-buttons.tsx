import { Apple } from "lucide-react";

import { Button } from "@/components/ui/button";
import { signInWithOAuth } from "@/features/auth/actions";

export function OAuthButtons() {
  return (
    <div className="space-y-3">
      <form action={signInWithOAuth}>
        <input type="hidden" name="provider" value="google" />
        <Button
          type="submit"
          variant="secondary"
          className="h-11 w-full gap-2 border border-border bg-card hover:bg-secondary"
        >
          <span aria-hidden="true" className="text-base font-semibold">
            G
          </span>
          Continue with Google
        </Button>
      </form>
      <form action={signInWithOAuth}>
        <input type="hidden" name="provider" value="apple" />
        <Button
          type="submit"
          variant="secondary"
          className="h-11 w-full gap-2 border border-border bg-card hover:bg-secondary"
        >
          <Apple aria-hidden="true" className="size-4" />
          Continue with Apple
        </Button>
      </form>
      <div className="flex items-center gap-3 py-2">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">or</span>
        <div className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
