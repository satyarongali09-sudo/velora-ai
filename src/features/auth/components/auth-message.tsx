import { cn } from "@/lib/utils";

type AuthMessageProps = {
  status?: "idle" | "success" | "error";
  message?: string;
};

export function AuthMessage({ status, message }: AuthMessageProps) {
  if (!message || status === "idle") {
    return null;
  }

  return (
    <p
      role={status === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-3 py-2 text-sm leading-6",
        status === "error"
          ? "border-destructive/30 bg-destructive/10 text-destructive-foreground"
          : "border-primary/25 bg-primary/10 text-foreground",
      )}
    >
      {message}
    </p>
  );
}
