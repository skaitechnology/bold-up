import { Skeleton } from "@/components/ui/misc";

/** Default skeleton of the athletes' side: a headline, a sentence, then rows separated by hairlines. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-[1320px] px-6 py-10 md:px-8 md:py-14" aria-busy="true">
      <Skeleton className="h-3 w-28 !rounded-full" />
      <Skeleton className="mt-5 h-11 w-[min(22rem,80%)]" />
      <Skeleton className="mt-4 h-4 w-[min(30rem,95%)] !rounded-full" />
      <div className="mt-8 flex gap-2">
        {[88, 112, 96, 120].map((width, index) => (
          <Skeleton key={index} className="h-10 !rounded-full" style={{ width }} />
        ))}
      </div>
      <div className="mt-10 divide-y divide-line border-y border-line">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 py-5">
            <Skeleton className="h-16 w-16 shrink-0 !rounded-2xl" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <Skeleton className="h-4 w-[min(16rem,70%)] !rounded-full" />
              <Skeleton className="h-3 w-[min(22rem,90%)] !rounded-full" />
            </div>
            <Skeleton className="hidden h-9 w-24 !rounded-full sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
