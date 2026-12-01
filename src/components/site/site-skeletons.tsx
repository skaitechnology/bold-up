import { Skeleton } from "@/components/ui/misc";

/** Rows of a list that is loading: a tile, two lines, separated by hairlines. */
export function RowsSkeleton({ rows = 5, tile = "h-14 w-14 !rounded-[18px]" }: { rows?: number; tile?: string }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-5">
          <Skeleton className={`shrink-0 ${tile}`} />
          <div className="min-w-0 flex-1 space-y-2.5">
            <Skeleton className="h-2.5 w-24 !rounded-full" />
            <Skeleton className="h-5 w-[min(18rem,75%)]" />
            <Skeleton className="h-3 w-[min(13rem,55%)] !rounded-full" />
          </div>
          <Skeleton className="hidden h-10 w-10 shrink-0 !rounded-full md:block" />
        </div>
      ))}
    </div>
  );
}

/** A listing (events, clubs, spots, gyms): the large header, a line of filters, rows on the left and the map on the right. */
export function ListingSkeleton({ tile }: { tile?: string }) {
  return (
    <div aria-busy="true">
      <div className="border-b border-line">
        <div className="mx-auto max-w-[1320px] px-6 pb-10 pt-10 md:px-8 md:pb-16 md:pt-16">
          <Skeleton className="h-3 w-36 !rounded-full" />
          <Skeleton className="mt-5 h-12 w-[min(26rem,85%)] md:h-20" />
          <Skeleton className="mt-6 h-4 w-[min(32rem,95%)] !rounded-full" />
          <Skeleton className="mt-3 h-4 w-[min(22rem,70%)] !rounded-full" />
        </div>
      </div>
      <div className="mx-auto max-w-[1320px] px-6 py-8 md:px-8 md:py-10">
        <div className="flex gap-2 overflow-hidden">
          {[84, 116, 128, 104, 132, 96].map((width, index) => (
            <Skeleton key={index} className="h-10 shrink-0 !rounded-full" style={{ width }} />
          ))}
        </div>
        <Skeleton className="mt-9 h-7 w-56" />
        <div className="mt-5 grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(380px,42%)] lg:gap-10">
          <div className="order-2 lg:order-1">
            <RowsSkeleton tile={tile} />
          </div>
          <Skeleton className="order-1 h-[280px] !rounded-[28px] md:h-[380px] lg:order-2 lg:h-[560px]" />
        </div>
      </div>
    </div>
  );
}

/** A detail page (an event, a place): the header with its tile and name, then the text and the side column. */
export function DetailSkeleton({ tile = "h-[92px] w-[92px] !rounded-[26px]" }: { tile?: string }) {
  return (
    <div aria-busy="true">
      <div className="border-b border-line">
        <div className="mx-auto max-w-[1320px] px-6 pb-9 pt-6 md:px-8 md:pb-14 md:pt-9">
          <Skeleton className="h-4 w-40 !rounded-full" />
          <div className="mt-10 flex flex-col gap-6 md:mt-16 md:flex-row md:items-end md:gap-9">
            <Skeleton className={`shrink-0 ${tile}`} />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-3 w-44 !rounded-full" />
              <Skeleton className="mt-5 h-11 w-[min(30rem,90%)] md:h-16" />
              <Skeleton className="mt-5 h-4 w-[min(20rem,70%)] !rounded-full" />
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto grid max-w-[1320px] gap-10 px-6 py-9 md:px-8 md:py-14 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16">
        <div className="space-y-4">
          <Skeleton className="h-3 w-28 !rounded-full" />
          {["100%", "94%", "88%", "62%"].map((width) => (
            <Skeleton key={width} className="h-4 !rounded-full" style={{ width }} />
          ))}
          <div className="!mt-10 divide-y divide-line border-y border-line">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between gap-6 py-4">
                <Skeleton className="h-3 w-24 !rounded-full" />
                <Skeleton className="h-4 w-40 !rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-5">
          <Skeleton className="h-[52px] !rounded-full" />
          <Skeleton className="h-[320px] !rounded-[24px]" />
        </div>
      </div>
    </div>
  );
}

/** A narrow page made of a headline and a list (messages, notifications). */
export function InboxSkeleton({ wide }: { wide?: boolean }) {
  return (
    <div className={`mx-auto px-6 py-9 md:px-8 md:py-14 ${wide ? "max-w-[1180px]" : "max-w-[760px]"}`} aria-busy="true">
      <Skeleton className="h-3 w-24 !rounded-full" />
      <Skeleton className="mt-4 h-10 w-56 md:h-12" />
      <div className="mt-9 max-w-[560px]">
        <RowsSkeleton rows={4} tile="h-[50px] w-[50px] !rounded-full" />
      </div>
    </div>
  );
}

/** An open conversation: its header, a few bubbles on each side, the input. */
export function ThreadSkeleton() {
  const bubbles = [
    { mine: false, width: "62%", height: 64 },
    { mine: true, width: "48%", height: 44 },
    { mine: false, width: "54%", height: 44 },
    { mine: true, width: "66%", height: 84 },
  ];
  return (
    <div className="mx-auto flex h-[calc(100dvh-64px-62px-env(safe-area-inset-bottom))] max-w-[820px] flex-col md:h-[calc(100dvh-72px-64px)] md:px-8 md:py-8" aria-busy="true">
      <div className="flex min-h-0 flex-1 flex-col md:rounded-[24px] md:border md:border-line">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Skeleton className="h-[42px] w-[42px] shrink-0 !rounded-full" />
          <Skeleton className="h-5 w-44" />
        </div>
        <div className="flex-1 space-y-3 px-4 py-6">
          {bubbles.map((bubble, index) => (
            <div key={index} className={bubble.mine ? "flex justify-end" : "flex justify-start"}>
              <Skeleton className="!rounded-[20px]" style={{ width: bubble.width, height: bubble.height }} />
            </div>
          ))}
        </div>
        <div className="flex items-end gap-2 border-t border-line px-3 py-3">
          <Skeleton className="h-12 flex-1 !rounded-[24px]" />
          <Skeleton className="h-12 w-12 shrink-0 !rounded-full" />
        </div>
      </div>
    </div>
  );
}
