/** Skeleton of a coach profile: the photo, the name as a headline with its figures, then the first sections next to the booking panel. */
export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="relative md:mx-auto md:grid md:max-w-[1320px] md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] md:items-center md:gap-10 md:px-8 md:pb-4 md:pt-10 lg:gap-16">
        <div className="skeleton h-[64dvh] max-h-[620px] min-h-[420px] w-full !rounded-none opacity-60 md:order-2 md:h-[min(76dvh,700px)] md:max-h-none md:!rounded-[32px]" />
        <div className="relative z-10 -mt-[150px] px-6 md:order-1 md:mt-0 md:px-0">
          <div className="skeleton h-7 w-48 !rounded-full" />
          <div className="skeleton mt-5 h-12 w-[min(19rem,85%)] md:h-20" />
          <div className="skeleton mt-2 h-12 w-[min(14rem,65%)] md:h-20" />
          <div className="skeleton mt-6 h-5 w-[min(22rem,90%)] !rounded-full" />
          <div className="mt-8 flex gap-8">
            {[0, 1, 2].map((index) => (
              <div key={index}>
                <div className="skeleton h-10 w-16" />
                <div className="skeleton mt-3 h-3 w-20 !rounded-full" />
              </div>
            ))}
          </div>
          <div className="mt-8 flex gap-2">
            {[120, 132, 108].map((width, index) => (
              <div key={index} className="skeleton h-10 !rounded-full" style={{ width }} />
            ))}
          </div>
        </div>
      </div>
      <div className="mx-auto grid max-w-[1320px] gap-12 px-6 pb-44 pt-12 md:px-8 md:pt-16 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16">
        <div className="min-w-0">
          <div className="skeleton h-8 w-40" />
          <div className="mt-6 space-y-3">
            {["100%", "94%", "88%", "60%"].map((width, index) => (
              <div key={index} className="skeleton h-4 max-w-2xl !rounded-full" style={{ width }} />
            ))}
          </div>
          <div className="skeleton mt-14 h-8 w-56" />
          <div className="mt-6 divide-y divide-line border-y border-line">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-start justify-between gap-5 py-5">
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="skeleton h-5 w-2/5" />
                  <div className="skeleton h-4 w-4/5 !rounded-full" />
                </div>
                <div className="skeleton h-7 w-16" />
              </div>
            ))}
          </div>
        </div>
        <div className="skeleton hidden h-[520px] !rounded-[28px] opacity-60 lg:block" />
      </div>
    </div>
  );
}
