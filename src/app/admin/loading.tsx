import { RowsSkeleton } from "@/components/site/site-skeletons";
import { Skeleton } from "@/components/ui/misc";

/** Back office: the page title, a line of controls, then rows. */
export default function Loading() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div>
        <Skeleton className="h-10 w-64 md:h-12" />
        <Skeleton className="mt-4 h-4 w-[min(28rem,90%)] !rounded-full" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        {[220, 150, 150, 110].map((width, index) => (
          <Skeleton key={index} className="h-11 shrink-0 !rounded-full" style={{ width }} />
        ))}
      </div>
      <RowsSkeleton rows={6} tile="h-[42px] w-[42px] !rounded-full" />
    </div>
  );
}
