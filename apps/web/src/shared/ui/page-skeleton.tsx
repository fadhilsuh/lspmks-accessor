import { Skeleton } from "@/shared/ui/skeleton";

const PANELS = ["left", "right"];
const METRICS = ["a", "b", "c", "d"];

/** Placeholder for a whole page while its first query loads. */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Memuat halaman">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {METRICS.map((key) => (
          <div key={key} className="flex flex-col gap-3 rounded-xl border p-4">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {PANELS.map((key) => (
          <div key={key} className="flex flex-col gap-3 rounded-xl border p-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
