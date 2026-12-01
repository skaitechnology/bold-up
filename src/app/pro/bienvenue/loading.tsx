export default function Loading() {
  return (
    <div className="mx-auto max-w-[720px]" aria-busy="true">
      <div className="skeleton h-3 w-28" />
      <div className="mt-3 flex gap-1.5">
        <div className="skeleton h-1 w-12" />
        <div className="skeleton h-1 w-12" />
      </div>
      <div className="skeleton mt-6 h-12 w-[78%]" />
      <div className="skeleton mt-3 h-5 w-[62%]" />
      <div className="skeleton mt-8 h-10 w-64 !rounded-full" />
      <div className="mt-10 flex items-center gap-4">
        <div className="skeleton h-[104px] w-[84px] !rounded-[22px]" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-3 w-48" />
          <div className="skeleton h-10 w-40 !rounded-full" />
        </div>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="skeleton h-12 !rounded-2xl" />
        <div className="skeleton h-12 !rounded-2xl" />
      </div>
      <div className="skeleton mt-8 h-32 !rounded-2xl" />
      <div className="mt-8 flex flex-wrap gap-2">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="skeleton h-10 w-28 !rounded-full" />
        ))}
      </div>
    </div>
  );
}
