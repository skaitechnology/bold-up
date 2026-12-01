export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="skeleton h-11 w-64 md:h-14" />
      <div className="skeleton mt-3 h-4 w-96 max-w-full" />
      <div className="mt-7 flex items-center gap-4 border-y border-line py-5">
        <div className="skeleton h-12 w-12 !rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-4 w-72 max-w-full" />
          <div className="skeleton h-3 w-56 max-w-full" />
        </div>
      </div>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="skeleton h-[380px] !rounded-[28px]" />
        ))}
      </div>
    </div>
  );
}
