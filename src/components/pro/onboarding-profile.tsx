"use client";

import { clsx } from "clsx";
import { ArrowRight, CalendarClock, Check, CloudAlert, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { SportIcon } from "@/components/brand/sport-icon";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveOnboardingAction, type OnboardingInput } from "@/lib/actions/pro";
import { QUALIFICATION_KINDS, type CoachFieldKey, type QualificationKind } from "@/lib/domain";
import type { ErrorCode } from "@/lib/errors";
import { useI18n } from "@/lib/i18n/client";
import { AvailabilityEditor } from "./availability-editor";
import { EyeToggle, FieldGroup, FieldTag, IconLegend, MissingMark, RequirementTags, type Requirement } from "./controls";
import { clearDraft, mergeDraft, readDraft, writeDraft, type OnboardingDraft } from "./onboarding-draft";
import { ParcoursEditor } from "./parcours-editor";
import { PhotoUploader } from "./photo-uploader";
import {
  BIO_MIN,
  HOUR_PRESET_KEYS,
  ONBOARDING_BIO_MAX,
  isBirthDate,
  languagesToStore,
  onboardingGaps,
  parseEuros,
  parseYears,
  specialtiesToStore,
  type OnboardingGap,
} from "./profile-draft";
import { WhereEditor } from "./where-editor";

type Rule = { weekday: number; start_time: string; end_time: string };
type Props = {
  userId: string;
  email: string;
  photoPath: string | null;
  /** The weekly hours as stored, and whether they were set day by day (then the presets step aside). */
  rules: Rule[];
  customHours: boolean;
  /** What the server has saved. */
  saved: OnboardingDraft;
  sports: { id: string; slug: string; icon: string; name: string }[];
};

const GAP_ANCHORS: Record<OnboardingGap, string> = {
  photo: "field-photo",
  last_name: "field-name",
  first_name: "field-name",
  birth_date: "field-birth-date",
  phone: "field-phone",
  address: "field-address",
  bio: "field-bio",
  sports: "field-sports",
  years: "field-years",
  diploma: "field-diploma",
  city: "field-city",
  formats: "field-formats",
  departments: "field-departments",
  hours: "field-hours",
  prices: "field-prices",
};

const AUTOSAVE_MS = 900;

function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line pt-9">
      <h2 className="display text-[24px] text-ink md:text-[28px]">{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Label({ children, missing, kinds }: { children: ReactNode; missing?: boolean; kinds: readonly Requirement[] }) {
  return (
    <span className="mb-2 block">
      <span className="block text-[15px] font-semibold text-ink">
        {children}
        {missing ? <MissingMark /> : null}
      </span>
      <RequirementTags kinds={kinds} className="mt-0.5" />
    </span>
  );
}

const noSubscription = () => () => {};

/**
 * Step 1 of the onboarding. What was typed before a reload comes back: the server copy first,
 * then whatever this tab had not sent yet (read once, after hydration).
 */
export function OnboardingProfile(props: Props) {
  const [store] = useState(() => {
    let value: string | null | undefined;
    return { read: () => (value === undefined ? (value = readDraft(props.userId)) : value) };
  });
  const json = useSyncExternalStore(noSubscription, store.read, () => null);
  return <OnboardingForm key={json ? "draft" : "server"} {...props} start={mergeDraft(props.saved, json)} />;
}

/** The form as the server action takes it. A date or a number being typed is sent once it makes sense. */
function toInput(draft: OnboardingDraft): OnboardingInput {
  return {
    firstName: draft.firstName,
    lastName: draft.lastName,
    birthDate: isBirthDate(draft.birthDate) ? draft.birthDate : "",
    phone: draft.phone,
    address: draft.address,
    postalCode: draft.postalCode,
    addressCity: draft.addressCity,
    yearsExperience: parseYears(draft.years),
    experience: draft.experience,
    headline: draft.headline,
    bio: draft.bio,
    sports: draft.sportIds,
    palmares: draft.parcours.palmares,
    interventions: draft.parcours.interventions,
    specialties: specialtiesToStore(draft.parcours),
    languages: languagesToStore(draft.parcours),
    diploma: draft.diplomaTitle.trim().length >= 2 ? { kind: draft.diplomaKind as QualificationKind, title: draft.diplomaTitle } : null,
    place: draft.where.placeChanged ? draft.where.place : null,
    formats: draft.where.formats,
    travelModes: draft.where.travelModes,
    departments: draft.where.departments,
    radius: draft.where.radius,
    school: draft.where.school,
    hourPresets: draft.presets,
    sessionPrice: capped(parseEuros(draft.sessionPrice), 1000),
    monthlyPrice: capped(parseEuros(draft.monthlyPrice), 10000),
    hidden: draft.flags.hidden,
    // the date of birth is part of the application: it cannot be left out
    skipped: draft.flags.skipped.filter((key) => key !== "birth_date"),
  };
}
const capped = (value: number | null, max: number) => (value != null && value <= max ? value : null);

function OnboardingForm({ userId, email, photoPath, rules, customHours, saved, sports, start }: Props & { start: OnboardingDraft }) {
  const { t } = useI18n();
  const o = t.pro.onboarding.profile;
  const router = useRouter();
  const [draft, setDraft] = useState(start);
  const [showGaps, setShowGaps] = useState(false);
  const [continuing, setContinuing] = useState(false);
  const [fine, setFine] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const set = <K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K] | ((current: OnboardingDraft[K]) => OnboardingDraft[K])) =>
    setDraft((current) => ({ ...current, [key]: typeof value === "function" ? (value as (current: OnboardingDraft[K]) => OnboardingDraft[K])(current[key]) : value }));
  const { parcours, where, flags } = draft;

  // ------------------------------------------------ saving, on its own, one request at a time
  const json = JSON.stringify(draft);
  const latest = useRef({ draft, json });
  const confirmed = useRef(JSON.stringify(saved));
  const queue = useRef<Promise<ErrorCode | null>>(Promise.resolve(null));
  useEffect(() => {
    latest.current = { draft, json };
  });

  /** Sends what is on screen if the server does not have it yet. Returns the error, if any. */
  const save = (autosave: boolean): Promise<ErrorCode | null> => {
    queue.current = queue.current.then(async () => {
      const sent = latest.current;
      if (autosave && sent.json === confirmed.current) return null;
      setSaveState("saving");
      try {
        const result = await saveOnboardingAction(toInput(sent.draft), autosave);
        if (!result.ok) {
          setSaveState("failed");
          return result.error;
        }
        confirmed.current = sent.json;
        if (latest.current.json === sent.json) clearDraft(userId);
        setSaveState("saved");
        return null;
      } catch {
        setSaveState("failed"); // offline: the tab keeps the draft
        return "generic" as const;
      }
    });
    return queue.current;
  };
  useEffect(() => {
    if (json === confirmed.current) return;
    writeDraft(userId, json);
    const timer = setTimeout(() => void save(true), AUTOSAVE_MS);
    return () => clearTimeout(timer);
    // `save` reads everything through refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json, userId]);

  const hidden = (key: CoachFieldKey) => flags.hidden.includes(key);
  const toggle = (list: "hidden" | "skipped", key: CoachFieldKey) => () =>
    set("flags", (current) => ({ ...current, [list]: current[list].includes(key) ? current[list].filter((item) => item !== key) : [...current[list], key] }));

  const gaps = onboardingGaps({
    hasPhoto: Boolean(photoPath),
    firstName: draft.firstName,
    lastName: draft.lastName,
    birthDate: draft.birthDate,
    phone: draft.phone,
    address: draft.address,
    postalCode: draft.postalCode,
    addressCity: draft.addressCity,
    bio: draft.bio,
    sports: draft.sportIds,
    years: draft.years,
    hasDiploma: draft.diplomaTitle.trim().length >= 2,
    hasCity: Boolean(where.place),
    formats: where.formats,
    departments: where.departments,
    hasHours: customHours ? rules.length > 0 : draft.presets.length > 0,
    sessionPrice: capped(parseEuros(draft.sessionPrice), 1000),
  });
  const missing = (key: OnboardingGap) => showGaps && gaps.includes(key);
  const bioLeft = Math.max(0, BIO_MIN - draft.bio.trim().length);

  const submit = async () => {
    setContinuing(true);
    const error = await save(false);
    setContinuing(false);
    if (error) {
      toast.error(t.common.errors[error]);
      return;
    }
    if (gaps.length) {
      setShowGaps(true);
      toast.error(o.gaps(gaps.length));
      // wait for the red marks to be on screen, then bring the first one into view
      requestAnimationFrame(() => document.getElementById(GAP_ANCHORS[gaps[0]!])?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }
    toast.success(o.saved);
    router.push("/pro/bienvenue?etape=documents");
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="space-y-10"
      data-testid="onboarding-profile"
    >
      <div className="space-y-4">
        <p className="flex items-center gap-2 text-[13px] text-muted">{t.pro.onboarding.requirementHint}</p>
        <IconLegend />
      </div>

      {/* ------------------------------------------------ who you are */}
      <div className="space-y-8">
        <div id="field-photo" className="scroll-mt-28" data-missing={missing("photo") ? "true" : undefined}>
          <div className={clsx("flex items-start gap-3 rounded-[24px] p-1", missing("photo") && "ring-1 ring-danger ring-offset-4 ring-offset-base")}>
            <div className="min-w-0 flex-1">
              <PhotoUploader userId={userId} photoPath={photoPath} name={`${draft.firstName} ${draft.lastName}`.trim()} mark={<>{missing("photo") ? <MissingMark /> : null}<RequirementTags kinds={["required"]} className="mt-0.5 flex" /></>} />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {hidden("photo") ? <FieldTag>{t.pro.fields.hiddenTag}</FieldTag> : null}
              <EyeToggle hidden={hidden("photo")} onToggle={toggle("hidden", "photo")} testId="eye-photo" />
            </div>
          </div>
        </div>

        <div id="field-name" className="grid scroll-mt-28 gap-4 sm:grid-cols-2">
          <label className="block">
            <Label missing={missing("last_name")} kinds={["required"]}>
              {o.lastName}
            </Label>
            <Input
              value={draft.lastName}
              onChange={(event) => set("lastName", event.target.value)}
              maxLength={40}
              placeholder={o.lastNamePlaceholder}
              autoComplete="family-name"
              aria-invalid={missing("last_name")}
              data-testid="onboarding-last-name"
            />
          </label>
          <label className="block">
            <Label missing={missing("first_name")} kinds={["required"]}>
              {o.firstName}
            </Label>
            <Input
              value={draft.firstName}
              onChange={(event) => set("firstName", event.target.value)}
              maxLength={40}
              placeholder={o.firstNamePlaceholder}
              autoComplete="given-name"
              aria-invalid={missing("first_name")}
              data-testid="onboarding-first-name"
            />
          </label>
        </div>

        <FieldGroup
          id="field-birth-date"
          label={o.birthDate}
          hint={o.birthDateHint}
          requirement={["required", "private"]}
          missing={missing("birth_date")}
          hidden={hidden("birth_date")}
          onHide={toggle("hidden", "birth_date")}
        >
          <Input
            type="date"
            value={draft.birthDate}
            onChange={(event) => set("birthDate", event.target.value)}
            min="1920-01-01"
            aria-label={o.birthDate}
            aria-invalid={missing("birth_date")}
            className="max-w-[220px]"
            autoComplete="bday"
            data-testid="onboarding-birth-date"
          />
        </FieldGroup>
      </div>

      {/* ------------------------------------------------ private contact details */}
      <Section title={o.contactTitle}>
        <div className="space-y-6">
          <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">
            <label id="field-phone" className="block scroll-mt-28">
              <Label missing={missing("phone")} kinds={["required", "private"]}>
                {o.phone}
              </Label>
              <Input
                type="tel"
                inputMode="tel"
                value={draft.phone}
                onChange={(event) => set("phone", event.target.value.replace(/[^0-9+().\s-]/g, ""))}
                maxLength={20}
                placeholder="06 12 34 56 78"
                autoComplete="tel"
                aria-invalid={missing("phone")}
                data-testid="onboarding-phone"
              />
            </label>
            <label className="block">
              <Label kinds={["private"]}>{o.email}</Label>
              <Input value={email} readOnly aria-readonly className="text-muted" />
              <span className="mt-1.5 block text-[12.5px] text-muted">{o.emailHint}</span>
            </label>
          </div>
          <div id="field-address" className="scroll-mt-28" data-missing={missing("address") ? "true" : undefined}>
            <label className="block">
              <Label missing={missing("address")} kinds={["required", "private"]}>
                {o.address}
              </Label>
              <Input
                value={draft.address}
                onChange={(event) => set("address", event.target.value)}
                maxLength={200}
                placeholder={o.addressPlaceholder}
                autoComplete="street-address"
                aria-invalid={missing("address")}
                data-testid="onboarding-address"
              />
            </label>
            <div className="mt-3 grid grid-cols-[120px_minmax(0,1fr)] gap-3">
              <Input
                value={draft.postalCode}
                onChange={(event) => set("postalCode", event.target.value)}
                maxLength={10}
                inputMode="numeric"
                placeholder={o.postalCode}
                aria-label={o.postalCode}
                autoComplete="postal-code"
                aria-invalid={missing("address")}
                data-testid="onboarding-postal-code"
              />
              <Input
                value={draft.addressCity}
                onChange={(event) => set("addressCity", event.target.value)}
                maxLength={80}
                placeholder={o.addressCity}
                aria-label={o.addressCity}
                autoComplete="address-level2"
                aria-invalid={missing("address")}
                data-testid="onboarding-address-city"
              />
            </div>
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------ presentation */}
      <Section title={o.presentationTitle}>
        <div className="space-y-8">
        <FieldGroup id="field-bio" label={o.bio} hint={o.bioHint} requirement={["required"]} missing={missing("bio")} hidden={hidden("bio")} onHide={toggle("hidden", "bio")}>
          <Textarea
            rows={5}
            maxLength={ONBOARDING_BIO_MAX}
            value={draft.bio}
            onChange={(event) => set("bio", event.target.value)}
            placeholder={o.bioPlaceholder}
            aria-label={o.bio}
            aria-invalid={missing("bio")}
            data-testid="onboarding-bio"
          />
          <p className="mt-1.5 flex justify-between gap-3 text-[12.5px] text-muted">
            <span className={clsx(missing("bio") && "text-danger")}>{bioLeft > 0 ? o.bioMin(bioLeft) : ""}</span>
            <span className="tabular" data-testid="onboarding-bio-count">
              {o.bioCount(draft.bio.length, ONBOARDING_BIO_MAX)}
            </span>
          </p>
        </FieldGroup>

        <label className="block">
          <Label kinds={["optional"]}>{o.headline}</Label>
          <span className="mt-0.5 block max-w-xl text-[13px] leading-snug text-muted">{o.headlineHint}</span>
          <Input data-testid="onboarding-headline" value={draft.headline} onChange={(event) => set("headline", event.target.value)} maxLength={120} placeholder={o.headlinePlaceholder} className="mt-3" />
        </label>

        </div>
      </Section>

      {/* ------------------------------------------------ activity */}
      <Section title={o.activityTitle}>
        <div className="space-y-8">
        <div id="field-sports" className="scroll-mt-28" data-missing={missing("sports") ? "true" : undefined}>
          <Label missing={missing("sports")} kinds={["required"]}>
            {o.sports}
          </Label>
          <p className="mt-0.5 max-w-xl text-[13px] leading-snug text-muted">{o.sportsHint}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {sports.map((sport) => {
              const active = draft.sportIds.includes(sport.id);
              return (
                <Chip
                  key={sport.id}
                  active={active}
                  onClick={() => set("sportIds", (current) => (active ? current.filter((id) => id !== sport.id) : current.length >= 10 ? current : [...current, sport.id]))}
                  data-testid={`onboarding-sport-${sport.slug}`}
                >
                  {active ? <Check size={14} strokeWidth={3} aria-hidden /> : <SportIcon icon={sport.icon} size={15} />}
                  {sport.name}
                </Chip>
              );
            })}
          </div>
        </div>
        <div className="grid gap-x-4 gap-y-8 sm:grid-cols-[200px_minmax(0,1fr)]">
          <label id="field-years" className="block scroll-mt-28">
            <Label missing={missing("years")} kinds={["required"]}>
              {o.years}
            </Label>
            <Input
              inputMode="numeric"
              value={draft.years}
              onChange={(event) => set("years", event.target.value.replace(/\D/g, "").slice(0, 2))}
              aria-invalid={missing("years")}
              placeholder="5"
              data-testid="onboarding-years"
            />
          </label>
          <label className="block">
            <Label kinds={["optional"]}>{o.experience}</Label>
            <Textarea rows={3} maxLength={2000} value={draft.experience} onChange={(event) => set("experience", event.target.value)} placeholder={o.experiencePlaceholder} data-testid="onboarding-experience" />
          </label>
        </div>
        </div>
      </Section>

      {/* ------------------------------------------------ parcours */}
      <Section title={t.pro.parcours.title}>
        <ParcoursEditor value={parcours} onChange={(patch) => set("parcours", (current) => ({ ...current, ...patch }))} flags={flags} onFlags={(next) => set("flags", next)} showRequirement />
        <div id="field-diploma" className="mt-8 scroll-mt-28" data-missing={missing("diploma") ? "true" : undefined}>
          <Label missing={missing("diploma")} kinds={["required"]}>
            {o.diploma}
          </Label>
              <p className="mt-0.5 max-w-xl text-[13px] leading-snug text-muted">{o.diplomaHint}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
                <Select value={draft.diplomaKind} onChange={(event) => set("diplomaKind", event.target.value)} aria-label={t.pro.profile.qualificationKind}>
                  {QUALIFICATION_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {t.common.qualificationKinds[kind]}
                    </option>
                  ))}
                </Select>
                <Input
                  value={draft.diplomaTitle}
                  onChange={(event) => set("diplomaTitle", event.target.value)}
                  maxLength={160}
                  placeholder={o.diplomaTitlePlaceholder}
                  aria-label={t.pro.profile.qualificationTitle}
                  aria-invalid={missing("diploma")}
                  data-testid="onboarding-diploma"
                />
              </div>
        </div>
      </Section>

      {/* ------------------------------------------------ where */}
      <Section title={t.pro.where.title}>
        <p className="-mt-3 mb-7 max-w-xl text-[14px] leading-relaxed text-muted">{t.pro.where.text}</p>
        <WhereEditor
          value={where}
          onChange={(patch) => set("where", (current) => ({ ...current, ...patch }))}
          flags={flags}
          onFlags={(next) => set("flags", next)}
          showRequirement
          missing={(["city", "formats", "departments"] as const).filter((key) => missing(key))}
          cityInputId="onboarding-city"
        />
      </Section>

      {/* ------------------------------------------------ usual hours */}
      <Section title={o.hours} id="field-hours">
        <Label missing={missing("hours")} kinds={["required"]}>
          {o.hoursHint}
        </Label>
        {customHours || fine ? (
          <AvailabilityEditor initial={rules} />
        ) : (
          <>
            <div className={clsx("mt-4 grid gap-2 sm:grid-cols-2", missing("hours") && "rounded-[22px] ring-1 ring-danger ring-offset-4 ring-offset-base")}>
              {HOUR_PRESET_KEYS.map((key) => {
                const active = draft.presets.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => set("presets", (current) => (active ? current.filter((item) => item !== key) : [...current, key]))}
                    className={clsx(
                      "press flex min-h-[64px] items-center gap-3 rounded-[20px] border px-4 py-3 text-left",
                      active ? "border-volt bg-volt-soft" : "border-line2 hover:border-ink",
                    )}
                    data-testid={`onboarding-hours-${key}`}
                  >
                    <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", active ? "bg-volt text-black" : "bg-sand2 text-ink2")}>
                      {active ? <Check size={16} strokeWidth={3} aria-hidden /> : <CalendarClock size={16} aria-hidden />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[14.5px] font-semibold text-ink">{o.presets[key].label}</span>
                      <span className="block text-[12.5px] tabular text-muted">{o.presets[key].range}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => setFine(true)} className="press mt-4 inline-flex min-h-11 items-center text-[14px] font-semibold text-ink underline underline-offset-4" data-testid="onboarding-hours-fine">
              {o.hoursFine}
            </button>
          </>
        )}
      </Section>

      {/* ------------------------------------------------ prices */}
      <Section title={o.prices} id="field-prices">
        <RequirementTags kinds={["required"]} className="-mt-3 mb-4 flex" />
        <div className="flex items-start gap-3">
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
            {(
              [
                { key: "session", value: draft.sessionPrice, set: (value: string) => set("sessionPrice", value), unit: o.perSession, placeholder: "45", invalid: missing("prices") },
                { key: "month", value: draft.monthlyPrice, set: (value: string) => set("monthlyPrice", value), unit: o.perMonth, placeholder: "149", invalid: false },
              ] as const
            ).map((field) => (
              <label
                key={field.key}
                className={clsx(
                  "block min-w-0 rounded-[20px] border bg-paper px-4 py-3 focus-within:border-ink",
                  field.invalid ? "border-danger" : "border-line2",
                )}
              >
                <span className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">€ {field.unit}</span>
                <input
                  inputMode="decimal"
                  value={field.value}
                  onChange={(event) => field.set(event.target.value.replace(/[^\d.,]/g, "").slice(0, 7))}
                  placeholder={field.placeholder}
                  aria-label={`${o.prices} ${field.unit}`}
                  aria-invalid={field.invalid}
                  className="stat mt-1.5 w-full min-w-0 bg-transparent text-[32px] text-ink outline-none"
                  data-testid={`onboarding-price-${field.key}`}
                />
              </label>
            ))}
          </div>
          <div className="flex h-[84px] shrink-0 items-center">
            <EyeToggle hidden={hidden("prices")} onToggle={toggle("hidden", "prices")} testId="eye-prices" />
          </div>
        </div>
        {missing("prices") ? (
          <p className="mt-2 text-[12.5px] text-danger">
            <MissingMark /> <span className="ml-1">{t.pro.fields.missing}</span>
          </p>
        ) : null}
        <p className="mt-3 max-w-xl text-[13px] leading-snug text-muted">{o.priceHint}</p>
        {hidden("prices") ? (
          <p className="animate-fade-up mt-4 flex items-start gap-3 rounded-[20px] bg-sand px-4 py-3.5 text-[13.5px] leading-relaxed text-ink2" data-testid="prices-hidden-note">
            <FieldTag>{t.pro.fields.hiddenTag}</FieldTag>
            <span>{o.pricesHiddenNote}</span>
          </p>
        ) : null}
      </Section>

      {/* ------------------------------------------------ continue */}
      <div className="border-t border-line pt-8">
        {showGaps && gaps.length ? (
          <p className="mb-4 text-[14px] font-medium text-danger" role="status">
            {o.gaps(gaps.length)}
          </p>
        ) : null}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Button type="submit" variant="accent" size="lg" iconRight={ArrowRight} loading={continuing} disabled={continuing} className="sm:min-w-[300px]" data-testid="onboarding-continue">
            {o.continue}
          </Button>
          <span className="inline-flex min-h-6 items-center gap-2 text-[13px] text-muted" aria-live="polite" data-testid="onboarding-save-state" data-state={saveState}>
            {saveState === "saving" ? (
              <>
                <LoaderCircle size={15} className="animate-spin" aria-hidden /> {t.pro.onboarding.saving}
              </>
            ) : saveState === "saved" ? (
              <>
                <Check size={15} strokeWidth={2.6} className="animate-pop text-volt" aria-hidden /> {t.pro.onboarding.autosaved}
              </>
            ) : saveState === "failed" ? (
              <>
                <CloudAlert size={15} className="text-danger" aria-hidden /> {t.pro.onboarding.saveFailed}
              </>
            ) : null}
          </span>
        </div>
      </div>
    </form>
  );
}
