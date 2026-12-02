export default function Loading() {
  return (
    <div className="mx-auto max-w-[760px]" aria-hidden>
      <div className="skeleton h-11 w-48 rounded-2xl" />
      <div className="mt-10 space-y-6">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center gap-3.5">
            <div className="skeleton h-12 w-12 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-40 rounded-full" />
              <div className="skeleton h-3 w-56 max-w-full rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
