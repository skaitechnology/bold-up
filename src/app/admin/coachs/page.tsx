import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Search, UserX } from "lucide-react";
import { SAP_FILTERS, type SapFilter } from "@/components/admin/sap";
import { SAP_TONES } from "@/components/admin/sap-tones";
import { ChipLink } from "@/components/ui/chip";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, EmptyState, PageHeader } from "@/components/ui/misc";
import { countSapWaiting, listCoachesAdmin } from "@/lib/data/admin";
import { listSports } from "@/lib/data/coaches";
import { formatDate } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { mediaUrl } from "@/lib/media";
import { VERIFICATION_TONES } from "@/lib/tones";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.coaches.title };
}

const STATUSES = ["draft", "awaiting_review", "changes_requested", "approved", "rejected", "suspended"] as const;
const selectClass = "h-11 !rounded-full border border-line2 bg-sand px-4 text-[14.5px] text-ink !outline-none transition-colors placeholder:text-faint hover:border-faint focus:border-volt cursor-pointer font-medium";

export default async function AdminCoachesPage({ searchParams }: { searchParams: Promise<{ q?: string; statut?: string; sport?: string; sap?: string }> }) {
  const [params, { t, locale }, sports, sapCount] = await Promise.all([searchParams, getI18n(), listSports(), countSapWaiting()]);
  const status = (STATUSES as readonly string[]).includes(params.statut ?? "") ? params.statut : undefined;
  const sap = (SAP_FILTERS as readonly string[]).includes(params.sap ?? "") ? (params.sap as SapFilter) : undefined;
  const coaches = await listCoachesAdmin({ q: params.q, status, sport: params.sport, sap });
  const c = t.admin.coaches;

  return (
    <div className="space-y-6">
      <PageHeader title={c.title} text={c.text} />
      <ChipLink href={sap === "waiting" ? "/admin/coachs" : "/admin/coachs?sap=waiting"} active={sap === "waiting"} size="sm" data-testid="admin-sap-waiting">
        {t.admin.sap.toReview}
        <span className="tabular opacity-60">{sapCount}</span>
      </ChipLink>
      <form method="get" className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">{c.search}</span>
          <Search size={17} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder={c.search}
            className="h-11 !rounded-full border border-line2 bg-sand px-4 text-[14.5px] text-ink !outline-none transition-colors placeholder:text-faint hover:border-faint focus:border-volt w-full !pl-11"
          />
        </label>
        <select name="statut" defaultValue={status ?? ""} aria-label={c.columns.status} className={selectClass}>
          <option value="">{c.allStatuses}</option>
          {STATUSES.map((item) => (
            <option key={item} value={item}>
              {t.common.verificationStatus[item]}
            </option>
          ))}
        </select>
        <select name="sport" defaultValue={params.sport ?? ""} aria-label={c.columns.sports} className={selectClass}>
          <option value="">{c.allSports}</option>
          {sports.map((sport) => (
            <option key={sport.id} value={sport.slug}>
              {localizedName(sport, locale)}
            </option>
          ))}
        </select>
        <select name="sap" defaultValue={sap ?? ""} aria-label={t.admin.sap.title} className={selectClass} data-testid="admin-sap-filter">
          <option value="">{t.admin.sap.all}</option>
          {SAP_FILTERS.map((item) => (
            <option key={item} value={item}>
              {t.admin.sap.filters[item]}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary">
          {t.common.nav.search}
        </Button>
      </form>

      <p className="eyebrow text-faint">{c.results(coaches.length)}</p>
      {coaches.length === 0 ? (
        <EmptyState icon={UserX} title={c.empty} />
      ) : (
        <div className="border-y border-line">
          <div className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_40px] gap-4 border-b border-line px-2 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint lg:grid">
            <span>{c.columns.coach}</span>
            <span>{c.columns.city}</span>
            <span>{c.columns.sports}</span>
            <span>{c.columns.status}</span>
            <span>{c.columns.created}</span>
            <span />
          </div>
          <ul>
            {coaches.map((coach) => (
              <li key={coach.id} className="border-t border-line first:border-t-0">
                <Link
                  href={`/admin/coachs/${coach.id}`}
                  className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-2 py-4 transition-colors hover:bg-paper focus-visible:!rounded-2xl lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_40px]"
                  data-testid="admin-coach-row"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar src={mediaUrl(coach.photo_path)} name={coach.display_name || coach.email} size={42} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 truncate font-display text-[15.5px] font-bold tracking-[-0.01em] text-ink">
                        <span className="truncate">{coach.display_name || "—"}</span>
                        {coach.is_demo ? <DemoBadge label={t.common.demo} /> : null}
                      </span>
                      <span className="block truncate text-[12.5px] text-muted">{coach.email}</span>
                    </span>
                  </span>
                  <span className="hidden truncate text-[14px] text-ink2 lg:block">{coach.city ?? "—"}</span>
                  <span className="hidden truncate text-[13.5px] text-muted lg:block">{coach.sports.map((sport) => localizedName(sport, locale)).join(", ") || "—"}</span>
                  <span className="flex flex-wrap items-center gap-1.5 justify-self-end lg:justify-self-start">
                    <Badge tone={VERIFICATION_TONES[coach.verification_status]} size="sm">
                      {t.common.verificationStatus[coach.verification_status]}
                    </Badge>
                    {coach.sap !== "none" ? (
                      <Badge tone={coach.sapWaiting ? "gold" : SAP_TONES[coach.sap]} size="sm" data-testid="admin-sap-status" data-sap={coach.sapWaiting ? "waiting" : coach.sap}>
                        {t.admin.sap.short[coach.sapWaiting ? "waiting" : coach.sap]}
                      </Badge>
                    ) : null}
                    {coach.verification_status === "approved" && !coach.is_published ? (
                      <Badge tone="outline" size="sm">
                        {c.hidden}
                      </Badge>
                    ) : null}
                  </span>
                  <span className="tabular hidden text-[13px] text-muted lg:block">{formatDate(coach.created_at, locale)}</span>
                  <ChevronRight size={17} aria-hidden className="hidden justify-self-end text-faint transition-[color,translate] duration-200 group-hover:translate-x-0.5 group-hover:text-ink lg:block" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
