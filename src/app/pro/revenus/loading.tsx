/** Shaped like « Mes revenus »: the title, the four figures, then the blocks. */
export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="skeleton h-11 w-64" />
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
