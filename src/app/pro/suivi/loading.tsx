export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="skeleton h-7 w-28 !rounded-full" />
      <div className="skeleton mt-4 h-11 w-80 max-w-full md:h-14" />
      <div className="skeleton mt-3 h-4 w-[520px] max-w-full" />
      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="space-y-4">
          <div className="skeleton h-7 w-44" />
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3.5 border-b border-line pb-4">
              <div className="skeleton h-[46px] w-[46px] !rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-40 max-w-full" />
                <div className="skeleton h-3 w-52 max-w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-[250px] !rounded-[24px]" />
          ))}
        </div>
      </div>
    </div>
  );
}
