export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="skeleton h-11 w-[78%] max-w-[520px] md:h-14" />
      <div className="skeleton mt-3 h-4 w-[520px] max-w-full" />
      <div className="mt-9 grid gap-6 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="flex gap-3.5">
            <div className="skeleton h-10 w-10 !rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-32" />
              <div className="skeleton h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-10 space-y-5">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="border-t border-line pt-6">
            <div className="skeleton h-5 w-72 max-w-full" />
            <div className="skeleton mt-2 h-3 w-96 max-w-full" />
            <div className="skeleton mt-4 h-24 !rounded-[20px]" />
          </div>
        ))}
      </div>
    </div>
  );
}
