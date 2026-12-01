/** Skeleton of « Mon agenda »: the headline, the next session and its counts, the calendar, then session cards. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-[1040px] px-6 py-10 md:px-8 md:py-14" aria-busy="true">
      <div className="skeleton h-12 w-[min(20rem,80%)] md:h-16" />
      <div className="skeleton mt-4 h-4 w-[min(24rem,90%)] !rounded-full" />

      <div className="mt-9 grid gap-8 border-y border-line py-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <div className="skeleton h-3 w-36 !rounded-full" />
          <div className="skeleton mt-4 h-9 w-[min(18rem,85%)]" />
          <div className="skeleton mt-4 h-4 w-[min(22rem,95%)] !rounded-full" />
        </div>
        <div className="flex gap-7">
          {[0, 1, 2].map((index) => (
            <div key={index}>
              <div className="skeleton h-10 w-12" />
              <div className="skeleton mt-3 h-3 w-16 !rounded-full" />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 rounded-[28px] bg-paper p-4 ring-1 ring-inset ring-line md:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="skeleton h-6 w-32" />
          <div className="skeleton h-11 w-full !rounded-full md:w-[380px]" />
        </div>
        <div className="skeleton mx-auto mt-6 h-6 w-44" />
        <div className="mt-6 grid gap-2 lg:grid-cols-7">
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className="skeleton h-12 !rounded-[16px] lg:h-[170px]" />
          ))}
        </div>
      </div>

      <div className="skeleton mt-10 h-12 w-56 !rounded-full" />
      <div className="mt-5 space-y-3">
        {[0, 1].map((index) => (
          <div key={index} className="flex gap-4 rounded-[24px] bg-paper p-4 ring-1 ring-inset ring-line md:p-5">
            <div className="skeleton h-[78px] w-[64px] shrink-0 !rounded-[18px]" />
            <div className="flex min-w-0 flex-1 flex-col gap-2.5 py-1">
              <div className="skeleton h-5 w-2/5" />
              <div className="skeleton h-4 w-3/5 !rounded-full" />
              <div className="skeleton h-4 w-4/5 !rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
