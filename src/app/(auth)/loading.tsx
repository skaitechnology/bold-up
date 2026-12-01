import { Skeleton } from "@/components/ui/misc";

/** Sign-in and sign-up: a headline, a sentence, two fields and the button. */
export default function Loading() {
  return (
    <div aria-busy="true">
      <Skeleton className="h-11 w-[min(20rem,90%)] md:h-14" />
      <Skeleton className="mt-5 h-4 w-[min(16rem,70%)] !rounded-full" />
      <div className="mt-10 space-y-5">
        {[0, 1].map((index) => (
          <div key={index}>
            <Skeleton className="h-3 w-28 !rounded-full" />
            <Skeleton className="mt-2.5 h-12 !rounded-2xl" />
          </div>
        ))}
        <Skeleton className="!mt-7 h-[52px] !rounded-full" />
      </div>
    </div>
  );
}
