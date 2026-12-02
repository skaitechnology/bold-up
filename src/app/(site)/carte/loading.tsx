/** The map page while its data loads: the search field, the filters and the weather, in place. */
export default function Loading() {
  return (
    <div className="relative h-[calc(100dvh-64px-60px-env(safe-area-inset-bottom))] overflow-hidden bg-sand md:h-[calc(100dvh-72px)]" aria-busy="true">
      <div className="skeleton absolute inset-0 !rounded-none opacity-60" />
      <div className="absolute inset-x-0 top-0 space-y-2.5 px-3 pt-3 md:px-5 md:pt-4">
        <div className="flex gap-2 md:max-w-[440px]">
          <div className="h-12 flex-1 rounded-2xl bg-paper" />
          <div className="h-12 w-12 rounded-2xl bg-paper" />
        </div>
        <div className="flex gap-2 overflow-hidden">
          {[128, 146, 92, 148, 116].map((width, index) => (
            <div key={index} className="h-10 shrink-0 rounded-full bg-paper" style={{ width }} />
          ))}
        </div>
      </div>
      <div className="absolute bottom-3 left-3 h-9 w-52 rounded-full bg-paper md:bottom-5 md:left-5" />
    </div>
  );
}
