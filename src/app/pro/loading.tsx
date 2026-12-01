/** Shaped like « Activité d'aujourd'hui »: greeting, availability, three figures, two lists. */
export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="skeleton h-4 w-36" />
      <div className="skeleton mt-3 h-11 w-[82%] max-w-[520px] md:h-14" />
      <div className="mt-8 flex items-center gap-4 border-y border-line py-5">
        <div className="skeleton h-3 w-3 !rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-4 w-64 max-w-full" />
          <div className="skeleton h-3 w-80 max-w-full" />
        </div>
        <div className="skeleton h-7 w-[52px] !rounded-full" />
      </div>
      <div className="grid grid-cols-3 gap-4 border-b border-line py-6">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="space-y-3">
            <div className="skeleton h-10 w-16 md:h-14 md:w-24" />
            <div className="skeleton h-3 w-24 max-w-full" />
          </div>
        ))}
      </div>
      <div className="mt-9 grid gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="skeleton h-7 w-56" />
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3.5 border-b border-line pb-4">
              <div className="skeleton h-10 w-14" />
              <div className="skeleton h-[42px] w-[42px] !rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-40 max-w-full" />
                <div className="skeleton h-3 w-52 max-w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <div className="skeleton h-40 !rounded-[24px]" />
          <div className="skeleton h-14" />
          <div className="skeleton h-14" />
        </div>
      </div>
    </div>
  );
}
