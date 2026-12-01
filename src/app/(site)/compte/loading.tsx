/** Shaped like the profile: identity, the status block, three counters, then the menu rows. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-[1320px] px-6 pb-16 pt-8 md:px-8 md:pb-24 md:pt-14">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-20">
        <div>
          <div className="flex items-center gap-5">
            <div className="skeleton h-[72px] w-[72px] shrink-0 !rounded-full md:h-24 md:w-24" />
            <div className="flex-1">
              <div className="skeleton h-3 w-20" />
              <div className="skeleton mt-3 h-9 w-64 max-w-full md:h-12" />
              <div className="skeleton mt-3 h-4 w-48" />
            </div>
          </div>
          <div className="skeleton mt-9 h-[420px] !rounded-[28px] md:mt-12" />
          <div className="mt-9 grid grid-cols-3 gap-4 border-y border-line py-6">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index}>
                <div className="skeleton h-11 w-14" />
                <div className="skeleton mt-3 h-3 w-20" />
              </div>
            ))}
          </div>
        </div>
        <div>
          <div className="skeleton h-3 w-28" />
          <div className="mt-3 border-y border-line">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 border-t border-line py-3.5 first:border-t-0">
                <div className="skeleton h-11 w-11 shrink-0 !rounded-full" />
                <div className="flex-1">
                  <div className="skeleton h-4 w-40" />
                  <div className="skeleton mt-2 h-3 w-56 max-w-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
