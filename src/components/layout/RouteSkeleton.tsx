import { Skeleton } from "@/components/ui/skeleton";

/**
 * Generisches Skeleton-Layout, das während Routenwechseln eingeblendet wird.
 * Bildet die typische inkludly-Page nach: PageHeader + 3 SectionCards.
 */
const RouteSkeleton = () => {
  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6 animate-fade-in">
      {/* PageHeader-Skeleton */}
      <div className="space-y-3">
        <Skeleton className="h-7 w-1/2" />
        <Skeleton className="h-4 w-3/4" />
      </div>

      {/* SectionCard-Skeletons */}
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-border bg-card p-5 space-y-3"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
        </div>
      ))}
    </div>
  );
};

export default RouteSkeleton;
