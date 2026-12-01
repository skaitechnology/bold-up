export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="skeleton h-11 w-56 md:h-14" />
      <div className="skeleton mt-3 h-4 w-96 max-w-full" />
      <div className="skeleton mt-6 h-12 w-full !rounded-full sm:w-[460px]" />
      <div className="mt-7 space-y-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="skeleton h-[168px] !rounded-[24px]" />
        ))}
      </div>
    </div>
  );
}
