export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="skeleton h-11 w-56 md:h-14" />
      <div className="skeleton mt-3 h-4 w-72 max-w-full" />
      <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3.5">
              <div className="skeleton h-12 w-12 !rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-40 max-w-full" />
                <div className="skeleton h-3 w-56 max-w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="skeleton hidden h-[420px] !rounded-[24px] lg:block" />
      </div>
    </div>
  );
}
