import type { Metadata } from "next";
import Link from "next/link";
import { Building2, ExternalLink, Mail } from "lucide-react";
import { VenueEditor } from "@/components/admin/venue-editor";
import { PlaceTile } from "@/components/places/place-bits";
import { DeleteButton } from "@/components/pro/delete-button";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { ChipLink } from "@/components/ui/chip";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { deleteInquiryAction, deleteVenueAction } from "@/lib/actions/venues";
import { listVenuesAdmin } from "@/lib/data/admin";
import { listSports } from "@/lib/data/coaches";
import { placeHref } from "@/lib/domain";
import { formatDateTimeCompact } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.admin.venues.title };
}

const FAMILIES = ["salles", "clubs", "street", "partenaires"] as const;
type Family = (typeof FAMILIES)[number];
const familyOf = (category: string): Exclude<Family, "partenaires"> => (category === "club" ? "clubs" : category === "street_workout" ? "street" : "salles");

export default async function AdminVenuesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const [params, { t, locale }, { venues: allVenues, inquiries }, sports] = await Promise.all([searchParams, getI18n(), listVenuesAdmin(), listSports()]);
  const v = t.admin.venues;
  const family = (FAMILIES as readonly string[]).includes(params.type ?? "") ? (params.type as Family) : null;
  const isPartner = (venue: { partner_status: string }) => venue.partner_status === "partner";
  const venues = family === "partenaires" ? allVenues.filter(isPartner) : family ? allVenues.filter((venue) => familyOf(venue.category) === family) : allVenues;
  const count = (key: Family) => allVenues.filter((venue) => familyOf(venue.category) === key).length;
  const sportOptions = sports.map(({ slug, name_fr, name_en }) => ({ slug, name_fr, name_en }));
  const tabs = [
    { key: null, label: v.filterAll, total: allVenues.length },
    { key: "salles" as const, label: v.filterGyms, total: count("salles") },
    { key: "clubs" as const, label: v.filterClubs, total: count("clubs") },
    { key: "street" as const, label: v.filterSpots, total: count("street") },
    { key: "partenaires" as const, label: v.filterPartners, total: allVenues.filter(isPartner).length },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title={v.title}
        text={v.text}
        right={<VenueEditor sports={sportOptions} defaultCategory={family === "clubs" ? "club" : family === "street" ? "street_workout" : "gym"} key={family ?? "all"} />}
      />

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {tabs.map((tab) => (
          <ChipLink key={tab.key ?? "all"} href={tab.key ? `/admin/salles?type=${tab.key}` : "/admin/salles"} active={family === tab.key} quiet={tab.key === null} size="sm" data-testid={`admin-venue-filter-${tab.key ?? "all"}`}>
            {tab.label}
            <span className="tabular opacity-60">{tab.total}</span>
          </ChipLink>
        ))}
      </div>

      {venues.length === 0 ? (
        <EmptyState icon={Building2} title={allVenues.length === 0 ? v.empty : v.emptyFilter} />
      ) : (
        <ul className="stagger divide-y divide-line border-y border-line">
          {venues.map((venue) => (
            <li key={venue.id} className="flex items-center gap-3.5 px-2 py-4" data-testid="admin-venue-row" data-category={venue.category}>
              <PlaceTile category={venue.category} name={venue.name} partner={venue.partner_status === "partner"} initials={venue.brand_initials} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-display text-[16.5px] font-bold tracking-[-0.015em] text-ink">
                  <span className="truncate">{venue.name}</span>
                  {venue.is_demo ? <DemoBadge label={t.common.demo} /> : null}
                </p>
                <p className="mt-0.5 truncate text-[13px] text-muted">
                  {[t.common.venueCategories[venue.category], venue.city, v.sources[venue.source as "admin" | "osm" | "demo"]].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge tone={venue.partner_status === "partner" ? "gold" : "outline"} size="sm">
                    {venue.partner_status === "partner" ? v.partner : v.listed}
                  </Badge>
                  {venue.partner_status === "partner" ? (
                    <span className="max-w-full truncate text-[12.5px] text-muted">{venue.partner_offer || v.noOffer}</span>
                  ) : null}
                  <Badge tone="outline" size="sm">
                    {venue.claim_status === "claimed" ? v.claimed : v.unclaimed}
                  </Badge>
                  {!venue.is_published ? (
                    <Badge tone="warn" size="sm">
                      {v.unpublished}
                    </Badge>
                  ) : null}
                </p>
              </div>
              <Link
                href={placeHref(venue)}
                target="_blank"
                aria-label={t.common.actions.view}
                className="press hidden h-10 w-10 items-center justify-center rounded-full text-ink2 transition-colors hover:bg-sand hover:text-ink focus-visible:!rounded-full sm:inline-flex"
              >
                <ExternalLink size={16} aria-hidden />
              </Link>
              <VenueEditor venue={venue} sports={sportOptions} />
              <DeleteButton action={deleteVenueAction} id={venue.id} label={`${t.common.actions.delete} — ${venue.name}`} success={v.deleted} />
            </li>
          ))}
        </ul>
      )}

      <section className="pt-6">
        <h2 className="display text-[24px] text-ink">{v.inquiries}</h2>
        {inquiries.length === 0 ? (
          <p className="mt-4 text-[14px] text-muted">{v.noInquiries}</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {inquiries.map((inquiry) => (
              <li key={inquiry.id} className="flex items-start gap-3.5 px-2 py-4" data-testid="admin-inquiry">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-sand text-muted">
                  <Mail size={17} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-semibold text-ink">
                    {v.inquiryFrom(inquiry.name)} <span className="font-normal text-muted">· {allVenues.find((venue) => venue.id === inquiry.venue_id)?.name}</span>
                  </p>
                  <a href={`mailto:${inquiry.email}`} className="text-[13.5px] text-ink2 underline decoration-line2 underline-offset-4 transition-colors hover:decoration-volt">
                    {inquiry.email}
                  </a>
                  <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-ink2">{inquiry.message}</p>
                  <p className="tabular mt-1.5 text-[12px] text-faint">{formatDateTimeCompact(inquiry.created_at, locale)}</p>
                </div>
                <DeleteButton action={deleteInquiryAction} id={inquiry.id} label={t.common.actions.delete} success={v.deleted} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
