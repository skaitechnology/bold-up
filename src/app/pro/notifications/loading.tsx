export default function Loading() {
  return (
    <div className="mx-auto max-w-[720px]" aria-busy="true">
      <div className="skeleton h-11 w-64 md:h-14" />
      <div className="skeleton mt-3 h-4 w-96 max-w-full" />
      <div className="mt-9 space-y-4">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3.5 border-b border-line pb-4">
            <div className="skeleton h-11 w-11 !rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-[72%]" />
              <div className="skeleton h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
