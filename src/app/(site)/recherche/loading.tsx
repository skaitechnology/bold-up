export default function Loading() {
  return (
    <div className="mx-auto max-w-[760px] px-5 pb-20 pt-7 md:px-8 md:pt-12" aria-hidden>
      <div className="skeleton h-14 !rounded-full" />
      <div className="mt-3 flex gap-2">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="skeleton h-9 w-20 !rounded-full" />
        ))}
      </div>
      <div className="mt-12 grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-5">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="skeleton aspect-[4/5] !rounded-[24px]" />
        ))}
      </div>
    </div>
  );
}
