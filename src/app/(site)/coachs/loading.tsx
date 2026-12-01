/** Skeleton of the coach search: the search row, the discipline tiles, then results next to the map. */
export default function Loading() {
  return (
    <div className="relative h-[calc(100dvh-64px-60px-env(safe-area-inset-bottom))] overflow-hidden md:h-[calc(100dvh-72px)] lg:grid lg:grid-cols-[minmax(440px,560px)_1fr]" aria-busy="true">
      <div className="flex h-full flex-col lg:border-r lg:border-line">
        <div className="hidden px-6 pt-8 lg:block">
          <div className="skeleton h-3 w-28 !rounded-full" />
          <div className="skeleton mt-4 h-10 w-64" />
          <div className="skeleton mt-2 h-10 w-44" />
        </div>
        <div className="px-4 pt-3 lg:px-6 lg:pt-5">
          <div className="flex gap-2">
            <div className="skeleton h-12 flex-1 !rounded-2xl" />
            <div className="skeleton h-12 w-12 !rounded-2xl" />
          </div>
          <div className="mt-3 flex gap-2 overflow-hidden lg:grid lg:grid-cols-6">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="skeleton h-[70px] w-[78px] shrink-0 !rounded-[20px] lg:w-auto" />
            ))}
          </div>
          <div className="mt-3 flex gap-2 overflow-hidden">
            {[96, 132, 104, 88].map((width, index) => (
              <div key={index} className="skeleton h-9 shrink-0 !rounded-full" style={{ width }} />
            ))}
          </div>
        </div>
        {/* phones: the map takes the middle, results wait at the bottom */}
        <div className="skeleton mt-3 min-h-0 flex-1 !rounded-none opacity-40 lg:hidden" />
        <div className="space-y-1 px-2 pb-4 pt-4 lg:mt-6 lg:flex-1 lg:px-3.5">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className={index > 0 ? "hidden gap-3.5 p-2.5 lg:flex" : "flex gap-3.5 p-2.5"}>
              <div className="skeleton h-[100px] w-[82px] shrink-0 !rounded-[16px] lg:h-[116px] lg:w-[94px]" />
              <div className="flex min-w-0 flex-1 flex-col gap-2.5 py-1.5">
                <div className="skeleton h-5 w-3/5" />
                <div className="skeleton h-3.5 w-4/5" />
                <div className="skeleton h-3.5 w-2/5" />
                <div className="skeleton mt-auto h-5 w-1/4 self-end" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="skeleton hidden h-full !rounded-none opacity-40 lg:block" />
    </div>
  );
}
