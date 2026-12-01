/** Shaped like the agenda: title, three figures, the view switch, then the week grid. */
export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="skeleton h-11 w-64 md:h-14" />
      <div className="skeleton mt-3 h-4 w-80 max-w-full" />
      <div className="skeleton mt-6 h-12 w-full !rounded-full sm:w-[340px]" />
      <div className="mt-7 grid grid-cols-3 gap-4 border-y border-line py-5">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="space-y-2.5">
            <div className="skeleton h-9 w-14 md:h-11 md:w-20" />
            <div className="skeleton h-3 w-24 max-w-full" />
          </div>
        ))}
      </div>
      <div className="mt-6 flex flex-col gap-4 md:flex-row md:justify-between">
        <div className="skeleton h-11 w-full !rounded-full md:w-[300px]" />
        <div className="skeleton h-10 w-full !rounded-full md:w-[360px]" />
      </div>
      <div className="mt-6 grid grid-cols-[30px_repeat(7,minmax(0,1fr))] gap-[3px] md:grid-cols-[44px_repeat(7,minmax(0,1fr))] md:gap-1.5">
        <span />
        {Array.from({ length: 7 }).map((_, index) => (
          <div key={index} className="skeleton h-[52px] !rounded-2xl" />
        ))}
        <span />
        {Array.from({ length: 7 }).map((_, index) => (
          <div key={index} className="skeleton h-[420px] !rounded-[10px]" />
        ))}
      </div>
    </div>
  );
}
