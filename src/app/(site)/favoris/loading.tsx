/** Shaped like the favourites: a headline, then portrait cards. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-[1320px] px-6 pb-16 pt-8 md:px-8 md:pb-24 md:pt-14">
      <div className="skeleton h-3 w-20" />
      <div className="skeleton mt-4 h-12 w-72 max-w-full md:h-[72px]" />
      <div className="skeleton mt-4 h-4 w-80 max-w-full" />
      <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 md:mt-14 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index}>
            <div className="skeleton aspect-[4/5] !rounded-[24px]" />
            <div className="skeleton mt-4 h-4 w-40" />
            <div className="skeleton mt-2 h-3 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
