import Link from "next/link";
import { clsx } from "clsx";
import { ArrowLeft, ArrowRight, ArrowUpRight, Clock, Globe, Info, MapPin, Navigation, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import { PinMap } from "@/components/map/area-map";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { DemoBadge, DemoNote, PartnerBadge } from "@/components/ui/badge";
import { Field, Input, Textarea } from "@/components/ui/field";
import { venueInquiryAction } from "@/lib/actions/venues";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import type { VenueCard } from "@/lib/search";
import type { PartnerExtra } from "./partners";
import { PlaceCard } from "./place-card";
import { PlaceTile, type SportLite } from "./place-bits";

type PlaceRow = {
  id: string;
  name: string;
  category: "gym" | "studio" | "shop" | "school" | "other" | "club" | "street_workout";
  address: string | null;
  postal_code: string | null;
  city: string | null;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  is_demo: boolean;
  partner_status?: string;
  claim_status?: string;
  partner_offer?: string | null;
  brand_initials?: string | null;
  opening_hours?: string | null;
};

export function placeAddress(place: Pick<PlaceRow, "address" | "postal_code" | "city">): string {
  return [place.address, [place.postal_code, place.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

export const isPartner = (place: Pick<PlaceRow, "partner_status">) => place.partner_status === "partner";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="press inline-flex min-h-9 items-center gap-2 text-[14px] font-medium text-muted transition-colors hover:text-ink">
      <ArrowLeft size={16} aria-hidden />
      {children}
    </Link>
  );
}

/**
 * Top of a place page, edge to edge: the way back, the tile (a partner's monogram on volt, or
 * the grey icon of the category), what the place is, its name in large type and where it is.
 * With a photo, the photo fills the header in black and white under a dark veil.
 */
export function PlaceHero({
  place,
  where,
  badges,
  t,
  back,
  photo,
  nameTestId = "place-name",
}: {
  place: PlaceRow;
  /** Kept for callers written when places had colours. */
  tone?: string;
  /** "Créteil · à 1,2 km de Créteil" */
  where: string;
  badges?: ReactNode;
  t: Dictionary;
  back?: { href: string; label: string };
  photo?: string | null;
  nameTestId?: string;
}) {
  const partner = isPartner(place);
  return (
    <header className={clsx("relative isolate overflow-hidden border-b border-line", !photo && "bg-night")} data-theme={photo ? "dark" : undefined} data-testid="place-hero" data-partner={partner ? "true" : undefined}>
      {photo ? (
        <>
          <img src={photo} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover brightness-[0.55] grayscale" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/70 to-black/30" />
        </>
      ) : (
        <span aria-hidden className="absolute -bottom-20 right-[-50px] -z-10 text-ink/[0.05] md:right-[5%]">
          <PlaceIcon category={place.category} size={400} />
        </span>
      )}
      <div className="mx-auto max-w-[1320px] px-6 pb-9 pt-6 md:px-8 md:pb-14 md:pt-9">
        {back ? <BackLink href={back.href}>{back.label}</BackLink> : null}
        <div className={clsx("flex flex-col gap-6 md:flex-row md:items-end md:gap-9", back ? "mt-10 md:mt-16" : "mt-4", photo && "md:mt-28")}>
          <PlaceTile category={place.category} name={place.name} partner={partner} initials={place.brand_initials} size="xl" className="animate-scale-in" />
          <div className="min-w-0 flex-1">
            <div className="animate-fade-up flex flex-wrap items-center gap-2.5">
              {partner ? <PartnerBadge label={t.places.partner.badge} /> : null}
              <span className="eyebrow inline-flex items-center gap-2 text-ink2">
                {partner ? null : <PlaceIcon category={place.category} size={14} className="text-muted" />}
                {t.common.venueCategories[place.category]}
              </span>
              {badges}
              {place.is_demo ? <DemoBadge label={t.common.demo} className="!h-7 !px-2.5" /> : null}
            </div>
            <h1 className="display animate-fade-up mt-5 max-w-[18ch] text-[38px] text-ink sm:text-[48px] md:text-[68px]" style={{ animationDelay: "60ms" }} data-testid={nameTestId}>
              {place.name}
            </h1>
            <p className="animate-fade-up mt-5 flex items-start gap-2 text-[15px] text-ink2 md:text-[16.5px]" style={{ animationDelay: "120ms" }}>
              <MapPin size={17} aria-hidden className="mt-[3px] shrink-0 text-muted" />
              {where}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}

/** Small hairline pill for the hero ("Gratuit", "24 h/24"…). `solid` is the one white pill of the row. */
export function HeroBadge({ children, solid }: { children: ReactNode; solid?: boolean }) {
  return (
    <span className={clsx("inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold", solid ? "bg-ink text-paper" : "text-ink2 ring-1 ring-inset ring-line2")}>
      {children}
    </span>
  );
}

/** Opening hours as written by the place: one line per day range when it separates them with « ; », « · » or line breaks. */
function Hours({ value }: { value: string }) {
  const lines = value
    .split(/\s*(?:[;\n]|\s·\s)\s*/)
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    <span className="block space-y-0.5">
      {lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </span>
  );
}

/**
 * What a partner page has and a public listing does not: the monogram, the « Partenaire
 * BoldUP » label, the partner's offer in large type and its opening hours. A fictional
 * partner (demo content) says so right under its offer.
 */
export function PartnerPanel({ place, t }: { place: PlaceRow; t: Dictionary }) {
  const p = t.places.partner;
  return (
    <section data-tone="partner" className="animate-fade-up rounded-[24px] border border-volt-line bg-volt-soft p-6" data-testid="partner-panel">
      <div className="flex items-center gap-4">
        <PlaceTile category={place.category} name={place.name} partner initials={place.brand_initials} />
        <div className="min-w-0">
          <PartnerBadge label={p.badge} size="sm" />
          <p className="mt-1.5 text-[13px] leading-snug text-ink2">{p.hint}</p>
        </div>
      </div>
      {place.partner_offer ? (
        <div className="mt-6 border-t border-volt-line pt-5">
          <h2 className="eyebrow text-volt">{p.offerTitle}</h2>
          <p className="display mt-2.5 text-[28px] leading-[1.05] text-ink" data-testid="partner-offer">
            {place.partner_offer}
          </p>
          <p className="mt-3 text-[13px] leading-relaxed text-ink2">{p.offerNote}</p>
          {place.is_demo ? (
            <DemoNote label={t.common.demo} className="mt-3 !text-ink2">
              {p.demoNote}
            </DemoNote>
          ) : null}
        </div>
      ) : place.is_demo ? (
        <DemoNote label={t.common.demo} className="mt-5 !text-ink2">
          {p.demoNote}
        </DemoNote>
      ) : null}
      {place.opening_hours ? (
        <div className="mt-5 flex items-start gap-3 border-t border-volt-line pt-5 text-[14px] leading-relaxed text-ink">
          <Clock size={17} aria-hidden className="mt-[3px] shrink-0 text-volt" />
          <div>
            <h2 className="eyebrow mb-1 text-ink2">{p.hours}</h2>
            <Hours value={place.opening_hours} />
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** The sober counterpart of the partner panel: says plainly that the page is a public listing. */
export function ListedNote({ place, t }: { place: PlaceRow; t: Dictionary }) {
  const p = t.places.partner;
  const claimed = place.claim_status === "claimed";
  return (
    <p data-tone="listed" className="flex items-start gap-3 rounded-2xl border border-line px-4 py-3.5 text-[13.5px] leading-relaxed text-muted" data-testid="listed-note">
      <Info size={17} aria-hidden className="mt-0.5 shrink-0" />
      <span>
        <span className="font-semibold text-ink2">{claimed ? p.claimed : p.listed}.</span> {claimed ? p.claimedHint : p.listedHint}
      </span>
    </p>
  );
}

/** Map with the pin of the place, its address, contact details, hours and a directions link. */
export function PlaceLocationCard({ place, t, source }: { place: PlaceRow; /** Kept for callers written when places had colours. */ tone?: string; t: Dictionary; source?: ReactNode }) {
  const address = placeAddress(place);
  const partner = isPartner(place);
  const line = "flex items-start gap-3 text-[14.5px] leading-relaxed text-ink2";
  return (
    <div className="overflow-hidden rounded-[24px] border border-line">
      <div className="h-[260px] bg-sand">
        <PinMap
          center={{ lat: place.lat, lng: place.lng }}
          title={place.name}
          partner={partner}
          kind={place.category === "club" ? "club" : place.category === "street_workout" ? "street_workout" : "venue"}
          tone={partner ? "partner" : place.category}
          fallback={t.site.search.mapUnavailable}
          className="h-full w-full"
        />
      </div>
      <div className="space-y-3.5 p-5">
        {address ? (
          <p className={line}>
            <MapPin size={17} aria-hidden className="mt-1 shrink-0 text-muted" />
            <span>
              <span className="sr-only">{t.places.detail.address} : </span>
              {address}
            </span>
          </p>
        ) : null}
        {/* a partner's hours are in its panel; any other place shows them here when it has some */}
        {!partner && place.opening_hours ? (
          <div className={line}>
            <Clock size={17} aria-hidden className="mt-1 shrink-0 text-muted" />
            <span>
              <span className="sr-only">{t.places.partner.hours} : </span>
              <Hours value={place.opening_hours} />
            </span>
          </div>
        ) : null}
        {place.phone ? (
          <a href={`tel:${place.phone.replace(/\s/g, "")}`} className={clsx(line, "transition-colors hover:text-ink")}>
            <Phone size={17} aria-hidden className="mt-1 shrink-0 text-muted" />
            <span className="tabular">{place.phone}</span>
          </a>
        ) : null}
        {place.website ? (
          <a href={place.website} target="_blank" rel="noopener noreferrer nofollow" className={clsx(line, "transition-colors hover:text-ink")}>
            <Globe size={17} aria-hidden className="mt-1 shrink-0 text-muted" />
            <span className="truncate underline decoration-line2 underline-offset-4">{place.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</span>
          </a>
        ) : null}
        <a
          href={`https://www.openstreetmap.org/directions?to=${place.lat}%2C${place.lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="press !mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-volt text-[14.5px] font-semibold text-black hover:brightness-110 focus-visible:!rounded-full"
          data-testid="place-directions"
        >
          <Navigation size={16} aria-hidden />
          {t.places.detail.directions}
        </a>
        {source ? <p className="pt-1 text-[11.5px] leading-snug text-faint">{source}</p> : null}
      </div>
    </div>
  );
}

/** "Do you manage this place?" — the form that reaches the back office, for places that are not partners. */
export function PlaceInquiryCard({ venueId, t }: { venueId: string; t: Dictionary }) {
  const v = t.site.venues;
  return (
    <section className="border-t border-line pt-7">
      <h2 className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-ink">{v.claimTitle}</h2>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{v.claimText}</p>
      <ActionForm action={venueInquiryAction} success={v.inquirySent} resetOnSuccess className="mt-5 space-y-3.5" data-testid="venue-inquiry">
        <input type="hidden" name="venueId" value={venueId} />
        <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <Field label={v.inquiryName}>
          <Input name="name" required minLength={2} maxLength={120} autoComplete="name" />
        </Field>
        <Field label={v.inquiryEmail}>
          <Input name="email" type="email" required maxLength={200} autoComplete="email" inputMode="email" autoCapitalize="none" />
        </Field>
        <Field label={v.inquiryMessage}>
          <Textarea name="message" required minLength={5} maxLength={2000} rows={3} placeholder={v.inquiryPlaceholder} />
        </Field>
        <SubmitButton variant="secondary" block>
          {v.inquirySend}
        </SubmitButton>
      </ActionForm>
    </section>
  );
}

/** Label of a section of a place page (« Le club », « Sur place »…): small, volt, above its content. */
export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="eyebrow text-volt">{children}</h2>;
}

export function SectionTitle({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <h2 className="display text-[30px] text-ink md:text-[44px]">{title}</h2>
        {text ? <p className="mt-3 max-w-2xl text-[15.5px] leading-relaxed text-muted">{text}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/** Other places of the same kind, nearest first. */
export function NearbyPlaces({
  title,
  places,
  sports,
  allHref,
  allLabel,
  t,
  locale,
  partners,
}: {
  title: string;
  places: VenueCard[];
  sports: readonly SportLite[];
  allHref: string;
  allLabel: string;
  t: Dictionary;
  locale: Locale;
  partners?: Record<string, PartnerExtra>;
}) {
  if (places.length === 0) return null;
  return (
    <section className="mt-16 border-t border-line pt-12 md:mt-20 md:pt-16">
      <SectionTitle
        title={title}
        action={
          <Link href={allHref} className="group inline-flex items-center gap-2 text-[14.5px] font-semibold text-ink underline decoration-line2 underline-offset-[6px] transition-colors hover:decoration-volt">
            {allLabel}
            <ArrowRight size={16} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        }
      />
      <div className="stagger mt-8 grid gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-3">
        {places.map((place) => (
          <PlaceCard key={place.id} place={place} sports={sports} t={t} locale={locale} partner={partners?.[place.id]} />
        ))}
      </div>
    </section>
  );
}

/** Cross-links between the kinds of places, shown at the bottom of each listing. */
export function AlsoRow({ current, t }: { current: "clubs" | "spots" | "venues" | "shops"; t: Dictionary }) {
  const a = t.places.also;
  const items = [
    { key: "clubs", href: "/clubs", category: "club", title: a.clubs, text: a.clubsText },
    { key: "spots", href: "/street-workout", category: "street_workout", title: a.spots, text: a.spotsText },
    { key: "venues", href: "/salles", category: "gym", title: a.venues, text: a.venuesText },
    { key: "shops", href: "/salles?type=shop", category: "shop", title: a.shops, text: a.shopsText },
  ].filter((item) => item.key !== current);
  return (
    <section className="mt-16 border-t border-line pt-10 md:mt-20" aria-label={a.title}>
      <h2 className="eyebrow text-faint">{a.title}</h2>
      <ul className="mt-2 grid gap-x-10 md:grid-cols-3">
        {items.map((item) => (
          <li key={item.key} className="border-b border-line md:border-b-0">
            <Link href={item.href} className="press group flex items-center gap-4 py-5 focus-visible:!rounded-2xl" data-testid={`also-${item.key}`}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line2 text-ink transition-colors duration-300 group-hover:border-volt group-hover:bg-volt group-hover:text-black">
                <PlaceIcon category={item.category} size={21} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[17px] font-extrabold tracking-[-0.02em] text-ink">{item.title}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{item.text}</span>
              </span>
              <ArrowUpRight size={18} aria-hidden className="shrink-0 text-faint transition-[color,translate] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-volt" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
