import { clsx } from "clsx";
import { Wordmark } from "@/components/brand/logo";

/**
 * "BoldUP PRO" written small (in a header pill, a menu row, the footer): the wordmark with
 * a « Pro » pill that stays readable at these sizes.
 */
export function ProMark({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-2 whitespace-nowrap", className)}>
      <Wordmark />
      <span className="rounded-full bg-volt-soft px-[7px] py-[3px] text-[9.5px] font-bold uppercase leading-none tracking-[0.14em] text-volt ring-1 ring-inset ring-volt-line">Pro</span>
    </span>
  );
}
