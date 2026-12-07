import { Busy } from "@/components/ui/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <Busy className="flex h-dvh flex-col bg-surface">
      <div className="h-16 shrink-0 border-b border-border bg-background" />
      <div className="flex flex-1">
        <div className="hidden w-96 space-y-6 border-r border-border bg-background p-5 md:block">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-11 w-full rounded-lg" />
          ))}
        </div>
        <div className="flex-1 p-6">
          <Skeleton className="h-full w-full rounded-2xl" />
        </div>
      </div>
    </Busy>
  );
}
