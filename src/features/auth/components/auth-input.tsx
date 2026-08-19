import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

type AuthInputProps = ComponentPropsWithoutRef<"input"> & {
  label: string;
};

export function AuthInput({ id, label, className, ...props }: AuthInputProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        id={id}
        className={cn(
          "flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition duration-200 ease-out placeholder:text-muted-foreground",
          "focus:border-primary/50 focus:ring-2 focus:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        {...props}
      />
    </div>
  );
}
