import { cn } from "@/lib/utils";

type VeloraMarkProps = {
  className?: string;
};

export function VeloraMark({ className }: VeloraMarkProps) {
  return (
    <svg
      aria-hidden="true"
      className={cn("size-5", className)}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M6.5 7.5 16 23.5 25.5 7.5"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="m11 7.5 5 8.2 5-8.2"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.64"
      />
      <circle cx="16" cy="25.5" r="1.7" fill="currentColor" />
    </svg>
  );
}

export function VeloraLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
        <VeloraMark className="size-5" />
      </span>
      <span className="text-base font-semibold">VELORA</span>
    </span>
  );
}
