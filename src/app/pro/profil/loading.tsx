/** Shaped like « Profil et revenus »: the portrait and name, the two tabs, then sections. */
export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="skeleton h-3 w-32" />
      <div className="mt-4 flex items-center gap-4 md:gap-6">
        <div className="skeleton h-[88px] w-[72px] !rounded-[22px] md:h-[116px] md:w-[94px]" />
        <div className="flex-1 space-y-3">
          <div className="skeleton h-9 w-[70%] max-w-[360px] md:h-12" />
          <div className="skeleton h-4 w-[55%] max-w-[280px]" />
          <div className="skeleton h-6 w-28 !rounded-full" />
        </div>
      </div>
      <div className="skeleton mt-6 h-12 w-full !rounded-full sm:w-[420px]" />
      <div className="mt-10 grid grid-cols-2 gap-6 border-y border-line py-7 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="space-y-3">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton h-12 w-24 md:h-16" />
            <div className="skeleton h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="mt-10 space-y-4">
        <div className="skeleton h-8 w-64" />
        <div className="skeleton h-12 !rounded-2xl" />
        <div className="skeleton h-12 !rounded-2xl" />
        <div className="skeleton h-36 !rounded-2xl" />
      </div>
    </div>
  );
}
