/** Shaped like « Aujourd'hui »: the title, then the lines of the day. */
export default function Loading() {
  return (
    <div aria-busy="true" className="mx-auto max-w-[720px]">
      <div className="skeleton h-4 w-36" />
      <div className="skeleton mt-3 h-11 w-64 md:h-16" />
      <div className="skeleton mt-4 h-4 w-44" />
      <div className="mt-12 space-y-8">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-4">
            <div className="skeleton h-8 w-[66px]" />
            <div className="skeleton h-[46px] w-[46px] !rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-40" />
              <div className="skeleton h-3 w-56 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
