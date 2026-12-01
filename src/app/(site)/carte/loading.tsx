/** The map page while its data loads: the map area, the search field, the chips and the rail, in place. */
export default function Loading() {
  return (
    <div className="relative h-[calc(100dvh-64px-60px-env(safe-area-inset-bottom))] overflow-hidden bg-sand md:h-[calc(100dvh-72px)]" aria-busy="true">
      <div className="skeleton absolute inset-0 !rounded-none opacity-60" />
      <div className="absolute inset-x-0 top-0 space-y-2.5 px-3 pt-3 md:px-5 md:pt-4">
        <div className="h-12 rounded-2xl bg-paper md:max-w-[420px]" />
        <div className="flex gap-2 overflow-hidden">
          {[76, 104, 96, 92, 138, 112].map((width, index) => (
            <div key={index} className="h-10 shrink-0 rounded-full bg-paper" style={{ width }} />
          ))}
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex gap-2.5 overflow-hidden px-3 pb-3 md:px-5 md:pb-5">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-[76px] w-[232px] shrink-0 rounded-[22px] bg-paper" />
        ))}
      </div>
    </div>
  );
}
