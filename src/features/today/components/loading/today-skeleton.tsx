import { CardShell } from "@/features/today/components/card-shell";
import { cn } from "@/lib/utils";

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div className={cn("velora-skeleton rounded-md", className)} />
  );
}

export function TodaySkeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <CardShell className="min-h-[260px] p-7 xl:col-span-8">
        <SkeletonBlock className="h-3 w-24" />
        <SkeletonBlock className="mt-7 h-8 w-3/4" />
        <SkeletonBlock className="mt-4 h-4 w-full" />
        <SkeletonBlock className="mt-2 h-4 w-2/3" />
        <SkeletonBlock className="mt-8 h-10 w-36" />
      </CardShell>
      <CardShell className="min-h-[260px] p-6 xl:col-span-4">
        <SkeletonBlock className="h-4 w-28" />
        <SkeletonBlock className="mt-6 h-4 w-full" />
        <SkeletonBlock className="mt-3 h-4 w-5/6" />
        <SkeletonBlock className="mt-3 h-4 w-4/6" />
      </CardShell>
    </div>
  );
}
