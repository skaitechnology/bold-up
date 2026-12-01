/** Shaped like the activity screen: a headline, the big ring, two smaller ones, then the week. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-[1320px] px-6 pb-16 pt-8 md:px-8 md:pb-24 md:pt-14">
      <div className="skeleton h-4 w-44" />
      <div className="skeleton mt-4 h-12 w-72 max-w-full md:h-[72px]" />
      <div className="skeleton mt-5 h-4 w-full max-w-xl" />
      <div className="mt-10 grid gap-10 md:mt-14 lg:grid-cols-2 lg:items-center lg:gap-16">
        <div className="flex justify-center">
          <div className="skeleton h-[264px] w-[264px] !rounded-full" />
        </div>
        <div>
          <div className="skeleton h-5 w-56" />
          <div className="mt-7 space-y-px">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="flex items-center gap-5 border-t border-line py-5">
                <div className="skeleton h-[84px] w-[84px] shrink-0 !rounded-full" />
                <div className="flex-1">
                  <div className="skeleton h-3 w-24" />
                  <div className="skeleton mt-3 h-9 w-40" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-14 border-t border-line pt-10 md:mt-20">
        <div className="skeleton h-9 w-60" />
        <div className="mt-9 flex h-[190px] items-end gap-2">
          {[62, 80, 40, 100, 34, 68, 78].map((height, index) => (
            <div key={index} className="skeleton flex-1 !rounded-t-lg !rounded-b-none" style={{ height: `${height}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
