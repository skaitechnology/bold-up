"use client";

import { BarChart } from "@/components/ui/motion";
import { formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";

/** A bar chart of amounts in cents, usable from a Server Component (the formatter lives on the client). */
export function MoneyBars({ data, highlight, height, className }: { data: { key: string; label: string; value: number }[]; highlight?: string; height?: number; className?: string }) {
  const { locale } = useI18n();
  return <BarChart data={data} highlight={highlight} height={height} className={className} format={(cents) => formatPrice(Math.round(cents / 100) * 100, locale)} />;
}
