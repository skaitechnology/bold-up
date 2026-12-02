"use client";

import Link from "next/link";
import { clsx } from "clsx";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  Check,
  ChevronRight,
  CreditCard,
  Handshake,
  Heart,
  Languages,
  LifeBuoy,
  LogOut,
  MessageCircle,
  SunMoon,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { SportIcon } from "@/components/brand/sport-icon";
import { CityCombobox, type PlaceValue } from "@/components/site/city-combobox";
import { LanguageSwitch } from "@/components/site/language-switch";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { DemoBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ChoiceChip, Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { ThemeChoice } from "@/components/ui/theme-toggle";
import { Sheet } from "@/components/ui/sheet";
import { saveAccountAction } from "@/lib/actions/account";
import { signOutAction } from "@/lib/actions/auth";
import { LEVELS, placeHref } from "@/lib/domain";
import { findCommune } from "@/lib/geo";
import { mapHref, monogram } from "@/lib/explore";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { intlLocale } from "@/lib/i18n/config";
import { DeletionRequest, PasswordForm } from "./account-extras";
import {
  bodyMassIndex,
  EMPTY_TRAINING_PROFILE,
  HEIGHT_LIMITS,
  isEmptyTrainingProfile,
  parseTrainingProfile,
  SESSIONS_PER_WEEK,
  SEXES,
  toNumber,
  TRAINING_PROFILE_KEY,
  WEIGHT_LIMITS,
  type TrainingProfile,
} from "./training-profile";

export type ProfileData = {
  fullName: string;
  email: string;
  phone: string | null;
  city: string | null;
  postalCode: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  favoriteSports: string[];
  level: string | null;
  goal: string | null;
};
export type ProfileSport = { id: string; slug: string; name_fr: string; name_en: string; icon: string };
/** A partner place (`venues.partner_status = 'partner'`), as the « Partenaires » sheet lists it. */
export type ProfilePartner = { id: string; slug: string; name: string; category: string; city: string | null; offer: string | null; monogram: string | null; isDemo: boolean };

type Panel = "info" | "payment" | "notifications" | "help" | "partners" | "delete";

const NOTIFICATION_PREFS_KEY = "bu.athlete.notifications.v1";
type NotificationPrefs = { reminders: boolean; promotions: boolean; newsletter: boolean };
// the prototype's defaults: reminders on, promotions and newsletter off
const DEFAULT_PREFS: NotificationPrefs = { reminders: true, promotions: false, newsletter: false };

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStored(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // private mode: the choice simply lasts for the visit
  }
}

// ---------------------------------------------------------------- rows

const rowClass = "press group flex min-h-[64px] w-full items-center gap-4 py-3.5 text-left";

function RowBody({ icon: Icon, label, hint, danger, trailing }: { icon: LucideIcon; label: string; hint?: string; danger?: boolean; trailing?: ReactNode }) {
  return (
    <>
      <span aria-hidden className={clsx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", danger ? "bg-danger-soft text-danger" : "bg-sand text-ink2")}>
        <Icon size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={clsx("block truncate text-[15.5px] font-semibold tracking-tight", danger ? "text-danger" : "text-ink")}>{label}</span>
        {hint ? <span className="mt-0.5 block truncate text-[13px] text-muted">{hint}</span> : null}
      </span>
      {trailing ?? <ChevronRight size={18} aria-hidden className="shrink-0 text-faint transition-transform duration-300 group-hover:translate-x-0.5" />}
    </>
  );
}

// ---------------------------------------------------------------- « Mes informations »

/** Date of birth, sex, height, weight, sessions per week: kept on this device only. */
function TrainingProfileFields() {
  const { t, locale } = useI18n();
  const i = t.athlete.profile.info;
  // this component only mounts when the sheet opens, in the browser
  const [profile, setProfile] = useState<TrainingProfile>(() => parseTrainingProfile(readStored(TRAINING_PROFILE_KEY)));
  const update = (patch: Partial<TrainingProfile>) => {
    const next = { ...profile, ...patch };
    setProfile(next);
    writeStored(TRAINING_PROFILE_KEY, isEmptyTrainingProfile(next) ? null : JSON.stringify(next));
  };
  const bmi = bodyMassIndex(toNumber(profile.height), toNumber(profile.weight));

  return (
    <section aria-labelledby="training-profile" className="border-t border-line pt-7">
      <h3 id="training-profile" className="display text-[20px] text-ink">
        {i.body}
      </h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{i.bodyText}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label={i.birthDate}>
          <Input type="date" value={profile.birthDate} max="2020-12-31" onChange={(event) => update({ birthDate: event.target.value })} data-testid="training-birth" />
        </Field>
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink">{i.sex}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={i.sex}>
            {SEXES.map((key) => (
              <Chip key={key} active={profile.sex === key} onClick={() => update({ sex: profile.sex === key ? "" : key })}>
                {i.sexOptions[key]}
              </Chip>
            ))}
          </div>
        </div>
        <Field label={i.height}>
          <Input type="number" inputMode="numeric" min={HEIGHT_LIMITS.min} max={HEIGHT_LIMITS.max} value={profile.height} onChange={(event) => update({ height: event.target.value })} data-testid="training-height" />
        </Field>
        <Field label={i.weight}>
          <Input type="number" inputMode="decimal" min={WEIGHT_LIMITS.min} max={WEIGHT_LIMITS.max} value={profile.weight} onChange={(event) => update({ weight: event.target.value })} data-testid="training-weight" />
        </Field>
      </div>
      {bmi ? (
        <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13.5px] text-muted" data-testid="training-bmi">
          <span>{i.bmi}</span>
          <span className="stat text-[22px] text-ink">{new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(bmi.value)}</span>
          <span className="font-semibold text-ink2">{i.bmiLabels[bmi.band]}</span>
          <span className="basis-full text-[12.5px] text-faint">{i.bmiHint}</span>
        </p>
      ) : null}
      <div className="mt-5">
        <p className="mb-1.5 text-[13px] font-semibold text-ink">{i.perWeek}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={i.perWeek}>
          {SESSIONS_PER_WEEK.map((key) => (
            <Chip key={key} active={profile.perWeek === key} onClick={() => update({ perWeek: profile.perWeek === key ? "" : key })}>
              {key}
            </Chip>
          ))}
        </div>
      </div>
      {!isEmptyTrainingProfile(profile) ? (
        <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Check size={14} aria-hidden className="text-volt" />
            {i.bodySaved}
          </span>
          <button
            type="button"
            className="press font-semibold text-ink2 underline underline-offset-4 hover:text-ink"
            onClick={() => {
              setProfile(EMPTY_TRAINING_PROFILE);
              writeStored(TRAINING_PROFILE_KEY, null);
            }}
          >
            {i.bodyClear}
          </button>
        </p>
      ) : null}
    </section>
  );
}

function InfoPanel({ profile, sports, isCustomer, onSaved }: { profile: ProfileData; sports: ProfileSport[]; isCustomer: boolean; onSaved: () => void }) {
  const { t, locale } = useI18n();
  const p = t.account.profile;
  const i = t.athlete.profile.info;
  const [goal, setGoal] = useState(profile.goal ?? "");
  const known = findCommune(profile.city);
  const [town, setTown] = useState<PlaceValue | null>(
    profile.city ? { name: profile.city, postcode: profile.postalCode ?? undefined, lat: profile.lat ?? known?.lat ?? NaN, lng: profile.lng ?? known?.lng ?? NaN } : null,
  );
  const objectives = Object.values(i.objectiveOptions);
  const addObjective = (text: string) => {
    if (goal.toLowerCase().includes(text.toLowerCase())) return;
    setGoal((goal.trim() ? `${goal.trim().replace(/[.,;]$/, "")}, ${text.toLowerCase()}` : text).slice(0, 300));
  };

  return (
    <div className="space-y-8 pb-2">
      {/* saved on the account: what the existing account page edited, all of it */}
      <ActionForm action={saveAccountAction} onSuccess={onSaved} className="space-y-7">
        <section aria-labelledby="account-identity">
          <h3 id="account-identity" className="display text-[20px] text-ink">
            {p.identity}
          </h3>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label={p.fullName}>
              <Input name="full_name" required minLength={2} maxLength={80} defaultValue={profile.fullName} autoComplete="name" />
            </Field>
            <Field label={p.email} hint={p.emailHint}>
              <Input value={profile.email} disabled readOnly />
            </Field>
            <Field label={p.phone} optional={t.common.optional}>
              <Input name="phone" type="tel" inputMode="tel" maxLength={20} defaultValue={profile.phone ?? ""} autoComplete="tel" />
            </Field>
            <Field label={t.search.address.label} optional={t.common.optional} hint={t.search.address.hint}>
              <Input name="address" maxLength={200} defaultValue={profile.address ?? ""} autoComplete="street-address" data-testid="account-address" />
            </Field>
            <div>
              <label htmlFor="account-town" className="mb-1.5 block text-[13px] font-semibold text-ink">
                {t.search.address.town}
              </label>
              <CityCombobox inputId="account-town" allowLocate={false} value={town} onChange={setTown} />
            </div>
          </div>
          <input type="hidden" name="city" value={town?.name ?? ""} />
          <input type="hidden" name="postal_code" value={town?.postcode ?? ""} />
          <input type="hidden" name="lat" value={town && Number.isFinite(town.lat) ? town.lat : ""} />
          <input type="hidden" name="lng" value={town && Number.isFinite(town.lng) ? town.lng : ""} />
        </section>

        {isCustomer ? (
          <section aria-labelledby="account-preferences" className="border-t border-line pt-7">
            <h3 id="account-preferences" className="display text-[20px] text-ink">
              {p.preferences}
            </h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{p.preferencesText}</p>
            <fieldset className="mt-5">
              <legend className="mb-3 text-[13px] font-semibold text-ink">{p.favoriteSports}</legend>
              <div className="flex flex-wrap gap-2">
                {sports.map((sport) => (
                  <ChoiceChip key={sport.id} name="favorite_sports" value={sport.slug} defaultChecked={profile.favoriteSports.includes(sport.slug)}>
                    <SportIcon icon={sport.icon} size={15} />
                    {localizedName(sport, locale)}
                  </ChoiceChip>
                ))}
              </div>
            </fieldset>
            <div className="mt-5 grid gap-4">
              <Field label={p.level}>
                <Select name="level" defaultValue={profile.level ?? ""}>
                  <option value="">{p.noLevel}</option>
                  {LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {t.common.levels[level]}
                    </option>
                  ))}
                </Select>
              </Field>
              <div>
                <Field label={p.goal} optional={t.common.optional}>
                  <Textarea name="goal" rows={2} maxLength={300} value={goal} onChange={(event) => setGoal(event.target.value)} placeholder={p.goalPlaceholder} />
                </Field>
                {/* the prototype's objectives, as one-tap suggestions for the free text above */}
                <div className="mt-2.5 flex flex-wrap items-center gap-2" role="group" aria-label={i.objectives}>
                  {objectives.map((text) => (
                    <Chip key={text} size="sm" onClick={() => addObjective(text)}>
                      {text}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <SubmitButton size="lg" block data-testid="account-save">
          {t.common.actions.save}
        </SubmitButton>
      </ActionForm>

      {isCustomer ? <TrainingProfileFields /> : null}

      <section aria-labelledby="account-security" className="border-t border-line pt-7">
        <h3 id="account-security" className="display text-[20px] text-ink">
          {p.security}
        </h3>
        <div className="mt-5">
          <PasswordForm />
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- the other sheets

function PaymentPanel() {
  const { t } = useI18n();
  const y = t.athlete.profile.payment;
  return (
    <div className="space-y-7 pb-2">
      <ul className="divide-y divide-line border-y border-line">
        {[
          { title: y.nowTitle, text: y.nowText },
          { title: y.noCardTitle, text: y.noCardText },
        ].map((item) => (
          <li key={item.title} className="flex gap-4 py-5">
            <span aria-hidden className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-volt text-black">
              <Check size={15} strokeWidth={2.6} />
            </span>
            <div>
              <p className="text-[15.5px] font-semibold tracking-tight text-ink">{item.title}</p>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{item.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <div>
        <p className="eyebrow text-muted">{y.soon}</p>
        <ul className="mt-3 space-y-3">
          {[
            { title: y.onlineTitle, text: y.onlineText },
            { title: y.imprintTitle, text: y.imprintText },
          ].map((item) => (
            <li key={item.title} className="rounded-[20px] border border-dashed border-line2 p-5">
              <p className="flex flex-wrap items-center gap-2.5 text-[15px] font-semibold text-ink2">
                {item.title}
                <span className="rounded-full border border-line2 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">{y.soon}</span>
              </p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{item.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12.5px] leading-relaxed text-faint">{y.note}</p>
      </div>
    </div>
  );
}

function NotificationsPanel() {
  const { t } = useI18n();
  const n = t.athlete.profile.notifications;
  const [prefs, setPrefs] = useState<NotificationPrefs>(() => {
    try {
      const stored = JSON.parse(readStored(NOTIFICATION_PREFS_KEY) ?? "null") as Partial<NotificationPrefs> | null;
      return {
        reminders: typeof stored?.reminders === "boolean" ? stored.reminders : DEFAULT_PREFS.reminders,
        promotions: typeof stored?.promotions === "boolean" ? stored.promotions : DEFAULT_PREFS.promotions,
        newsletter: typeof stored?.newsletter === "boolean" ? stored.newsletter : DEFAULT_PREFS.newsletter,
      };
    } catch {
      return DEFAULT_PREFS;
    }
  });
  const toggle = (key: keyof NotificationPrefs, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    writeStored(NOTIFICATION_PREFS_KEY, JSON.stringify(next));
  };

  return (
    <div className="space-y-8 pb-2">
      {/* what is really sent today: in-app notifications, always on */}
      <section aria-labelledby="notifications-live">
        <h3 id="notifications-live" className="eyebrow text-muted">
          {n.liveTitle}
        </h3>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {[
            { title: n.confirmations, text: n.confirmationsText },
            { title: n.messages, text: n.messagesText },
          ].map((item) => (
            <li key={item.title} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0">
                <p className="text-[14.5px] font-medium text-ink">{item.title}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-muted">{item.text}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] font-semibold text-volt">
                <Check size={14} aria-hidden />
                {n.alwaysOn}
              </span>
            </li>
          ))}
        </ul>
        <Link href="/notifications" className={buttonClass({ variant: "secondary", className: "mt-4" })}>
          {n.open}
          <ArrowRight size={17} aria-hidden />
        </Link>
      </section>

      {/* what is announced: the choice is kept on the device, and the sheet says so */}
      <section aria-labelledby="notifications-soon">
        <h3 id="notifications-soon" className="eyebrow text-muted">
          {n.soonTitle}
        </h3>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{n.soonText}</p>
        <div className="mt-3 divide-y divide-line border-y border-line [&>*]:py-4">
          <Switch checked={prefs.reminders} onChange={(value) => toggle("reminders", value)} label={n.reminders} description={n.remindersText} />
          <Switch checked={prefs.promotions} onChange={(value) => toggle("promotions", value)} label={n.promotions} description={n.promotionsText} />
          <Switch checked={prefs.newsletter} onChange={(value) => toggle("newsletter", value)} label={n.newsletter} description={n.newsletterText} />
        </div>
      </section>
    </div>
  );
}

function HelpPanel() {
  const { t } = useI18n();
  const h = t.athlete.profile.help;
  return (
    <div className="space-y-7 pb-2">
      <div className="divide-y divide-line border-y border-line">
        {Object.entries(h.faq).map(([key, item]) => (
          <details key={key} className="group/faq">
            <summary className="press flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {item.q}
              <ChevronRight size={18} aria-hidden className="shrink-0 text-faint transition-transform duration-300 group-open/faq:rotate-90" />
            </summary>
            <p className="pb-5 pr-8 text-[14px] leading-relaxed text-muted">{item.a}</p>
          </details>
        ))}
      </div>
      <div>
        <p className="text-[15.5px] font-semibold tracking-tight text-ink">{h.contactTitle}</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{h.contactText}</p>
        <Link href="/messages" className={buttonClass({ className: "mt-4" })}>
          <MessageCircle size={17} aria-hidden />
          {h.messages}
        </Link>
      </div>
      <p className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted">
        <Link href="/conditions" className="underline underline-offset-4 hover:text-ink">
          {h.terms}
        </Link>
        <Link href="/confidentialite" className="underline underline-offset-4 hover:text-ink">
          {h.privacy}
        </Link>
      </p>
    </div>
  );
}

function PartnersPanel({ partners }: { partners: ProfilePartner[] }) {
  const { t } = useI18n();
  const r = t.athlete.profile.partners;
  return (
    <div className="space-y-6 pb-2">
      {partners.length === 0 ? (
        <p className="border-y border-line py-8 text-[14.5px] text-muted">{r.empty}</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {partners.map((partner) => (
            <li key={partner.id}>
              <Link href={placeHref(partner)} data-tone="partner" className="press group flex items-center gap-4 py-4" data-testid="profile-partner">
                <span aria-hidden className="display flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-volt text-[16px] text-black">
                  {monogram(partner.name, partner.monogram)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[15.5px] font-semibold tracking-tight text-ink">{partner.name}</span>
                    {partner.isDemo ? <DemoBadge label={t.common.demo} className="shrink-0" /> : null}
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] text-muted">
                    {[t.common.venueCategories[partner.category as keyof typeof t.common.venueCategories] ?? partner.category, partner.city].filter(Boolean).join(" · ")}
                  </span>
                  <span className="mt-1.5 block text-[12.5px] font-semibold text-volt">{partner.offer ? `${r.offer} · ${partner.offer}` : r.noOffer}</span>
                </span>
                <ChevronRight size={18} aria-hidden className="shrink-0 text-faint transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link href={mapHref({ partners: true })} className={buttonClass({ variant: "secondary" })}>
        {r.map}
        <ArrowRight size={17} aria-hidden />
      </Link>
      <p className="text-[12.5px] leading-relaxed text-faint">{r.note}</p>
    </div>
  );
}

// ---------------------------------------------------------------- the menu

/**
 * The profile's menu: every row does something. Six open a sheet (information, payment,
 * notifications, help, partners, account deletion), three lead to a page, one switches the
 * language and one signs out.
 */
export function ProfileMenu({
  profile,
  sports,
  partners,
  isCustomer,
  deletionPending,
}: {
  profile: ProfileData;
  sports: ProfileSport[];
  partners: ProfilePartner[];
  isCustomer: boolean;
  /** The sentence shown when a deletion request is already being handled, or null. */
  deletionPending: string | null;
}) {
  const { t } = useI18n();
  const m = t.athlete.profile.menu;
  const x = t.athlete.profile;
  const [panel, setPanel] = useState<Panel | null>(null);
  const close = () => setPanel(null);

  const sheets: { key: Panel; icon: LucideIcon; label: string; hint: string; show: boolean }[] = [
    { key: "info", icon: UserRound, label: m.info, hint: isCustomer ? m.infoHint : m.infoHintAccount, show: true },
    { key: "payment", icon: CreditCard, label: m.payment, hint: m.paymentHint, show: isCustomer },
    { key: "notifications", icon: Bell, label: m.notifications, hint: m.notificationsHint, show: true },
    { key: "help", icon: LifeBuoy, label: m.help, hint: m.helpHint, show: true },
    { key: "partners", icon: Handshake, label: m.partners, hint: m.partnersHint(partners.length), show: isCustomer },
  ];
  const links: { href: string; icon: LucideIcon; label: string; hint?: string }[] = isCustomer
    ? [
        { href: "/favoris", icon: Heart, label: m.favorites },
        { href: "/reservations", icon: CalendarCheck, label: m.bookings, hint: m.bookingsHint },
      ]
    : [];

  return (
    <>
      <nav aria-label={m.account}>
        <h2 className="eyebrow mb-2 text-muted">{m.account}</h2>
        <ul className="divide-y divide-line border-y border-line">
          {sheets
            .filter((row) => row.show)
            .map((row) => (
              <li key={row.key}>
                <button type="button" onClick={() => setPanel(row.key)} aria-haspopup="dialog" className={rowClass} data-testid={`profile-row-${row.key}`}>
                  <RowBody icon={row.icon} label={row.label} hint={row.hint} />
                </button>
              </li>
            ))}
          <li className="flex min-h-[64px] items-center gap-4 py-3.5">
            <RowBody icon={Languages} label={m.language} trailing={<LanguageSwitch />} />
          </li>
          <li className="flex min-h-[64px] items-center gap-4 py-3.5">
            <RowBody icon={SunMoon} label={t.common.theme.title} trailing={<ThemeChoice />} />
          </li>
        </ul>

        {links.length ? (
          <>
            <h2 className="eyebrow mb-2 mt-9 text-muted">{m.shortcuts}</h2>
            <ul className="divide-y divide-line border-y border-line">
              {links.map((row) => (
                <li key={row.href}>
                  <Link href={row.href} className={rowClass} data-testid={`profile-link-${row.href.slice(1)}`}>
                    <RowBody icon={row.icon} label={row.label} hint={row.hint} />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <ul className="mt-9 divide-y divide-line border-y border-line">
          <li>
            <form action={signOutAction}>
              <button type="submit" className={rowClass} data-testid="logout">
                <RowBody icon={LogOut} label={t.common.nav.logout} trailing={<span />} />
              </button>
            </form>
          </li>
          <li>
            <button type="button" onClick={() => setPanel("delete")} aria-haspopup="dialog" className={rowClass} data-testid="profile-row-delete">
              <RowBody icon={Trash2} label={m.delete} hint={deletionPending ? m.deletePendingHint : m.deleteHint} danger />
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={panel === "info"} onClose={close} title={x.info.title} description={x.info.text} closeLabel={t.common.actions.close} size="lg">
        <InfoPanel profile={profile} sports={sports} isCustomer={isCustomer} onSaved={close} />
      </Sheet>
      <Sheet open={panel === "payment"} onClose={close} title={x.payment.title} description={x.payment.text} closeLabel={t.common.actions.close}>
        <PaymentPanel />
      </Sheet>
      <Sheet open={panel === "notifications"} onClose={close} title={x.notifications.title} description={x.notifications.text} closeLabel={t.common.actions.close}>
        <NotificationsPanel />
      </Sheet>
      <Sheet open={panel === "help"} onClose={close} title={x.help.title} description={x.help.text} closeLabel={t.common.actions.close}>
        <HelpPanel />
      </Sheet>
      <Sheet open={panel === "partners"} onClose={close} title={x.partners.title} description={x.partners.text} closeLabel={t.common.actions.close}>
        <PartnersPanel partners={partners} />
      </Sheet>
      <Sheet open={panel === "delete"} onClose={close} title={x.deletion.title} description={t.account.profile.privacyText} closeLabel={t.common.actions.close}>
        <div className="pb-2">{deletionPending ? <Notice tone="warn">{deletionPending}</Notice> : <DeletionRequest />}</div>
      </Sheet>
    </>
  );
}
