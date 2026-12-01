"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { ArrowRight, CalendarClock, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { SportIcon } from "@/components/brand/sport-icon";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveOnboardingAction } from "@/lib/actions/pro";
import { QUALIFICATION_KINDS, type CoachFieldKey, type QualificationKind } from "@/lib/domain";
import { useI18n } from "@/lib/i18n/client";
import { EyeToggle, FieldGroup, FieldTag, IconLegend, MissingMark } from "./controls";
import { ParcoursEditor } from "./parcours-editor";
import { PhotoUploader } from "./photo-uploader";
import {
  BIO_MIN,
  HOUR_PRESET_KEYS,
  ONBOARDING_BIO_MAX,
  languagesToStore,
  onboardingGaps,
  parseEuros,
  specialtiesToStore,
  type FieldFlags,
  type HourPreset,
  type OnboardingGap,
  type ParcoursValue,
  type WhereValue,
} from "./profile-draft";
import { WhereEditor } from "./where-editor";

export type OnboardingInitial = {
  userId: string;
  photoPath: string | null;
  firstName: string;
  lastName: string;
  birthDate: string;
  headline: string;
  bio: string;
  sportIds: string[];
  parcours: ParcoursValue;
  where: WhereValue;
  flags: FieldFlags;
  /** Price of the coach's first service, in euros, when there is one. */
  sessionPrice: number | null;
  monthlyPrice: number | null;
  qualificationCount: number;
  ruleCount: number;
};

const GAP_ANCHORS: Record<OnboardingGap, string> = {
  photo: "field-photo",
  last_name: "field-name",
  first_name: "field-name",
  bio: "field-bio",
  sports: "field-sports",
  diploma: "field-diploma",
  city: "field-city",
  formats: "field-formats",
  departments: "field-departments",
  hours: "field-hours",
  prices: "field-prices",
};

function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line pt-9">
      <h2 className="display text-[24px] text-ink md:text-[28px]">{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

/**
 * Step 1 of the onboarding, « Création de votre profil ». One screen, saved as a whole:
 * the button keeps whatever is filled in, shows what is missing and scrolls to it.
 */
export function OnboardingProfile({ initial, sports }: { initial: OnboardingInitial; sports: { id: string; slug: string; icon: string; name: string }[] }) {
  const { t } = useI18n();
  const o = t.pro.onboarding.profile;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<"continue" | "later" | null>(null);
  const [showGaps, setShowGaps] = useState(false);

  const [firstName, setFirstName] = useState(initial.firstName);
  const [lastName, setLastName] = useState(initial.lastName);
  const [birthDate, setBirthDate] = useState(initial.birthDate);
  const [headline, setHeadline] = useState(initial.headline);
  const [bio, setBio] = useState(initial.bio);
  const [sportIds, setSportIds] = useState(initial.sportIds);
  const [parcours, setParcours] = useState(initial.parcours);
  const [where, setWhere] = useState(initial.where);
  const [flags, setFlags] = useState(initial.flags);
  const [diplomaKind, setDiplomaKind] = useState<QualificationKind>("bpjeps");
  const [diplomaTitle, setDiplomaTitle] = useState("");
  const [presets, setPresets] = useState<HourPreset[]>([]);
  const [sessionPrice, setSessionPrice] = useState(initial.sessionPrice == null ? "" : String(initial.sessionPrice));
  const [monthlyPrice, setMonthlyPrice] = useState(initial.monthlyPrice == null ? "" : String(initial.monthlyPrice));

  const hidden = (key: CoachFieldKey) => flags.hidden.includes(key);
  const skipped = (key: CoachFieldKey) => flags.skipped.includes(key);
  const toggle = (list: "hidden" | "skipped", key: CoachFieldKey) => () =>
    setFlags((current) => ({ ...current, [list]: current[list].includes(key) ? current[list].filter((item) => item !== key) : [...current[list], key] }));

  const gaps = onboardingGaps({
    hasPhoto: Boolean(initial.photoPath),
    firstName,
    lastName,
    bio,
    sports: sportIds,
    hasDiploma: initial.qualificationCount > 0 || diplomaTitle.trim().length >= 2,
    hasCity: Boolean(where.place),
    formats: where.formats,
    departments: where.departments,
    hasHours: initial.ruleCount > 0 || presets.length > 0,
    sessionPrice: parseEuros(sessionPrice),
  });
  const missing = (key: OnboardingGap) => showGaps && gaps.includes(key);
  const bioLeft = Math.max(0, BIO_MIN - bio.trim().length);

  const submit = (next: "continue" | "later") => {
    setMode(next);
    startTransition(async () => {
      const result = await saveOnboardingAction({
        firstName,
        lastName,
        birthDate: skipped("birth_date") ? "" : birthDate,
        headline,
        bio,
        sports: sportIds,
        palmares: parcours.palmares,
        interventions: parcours.interventions,
        specialties: specialtiesToStore(parcours),
        languages: languagesToStore(parcours),
        diploma: initial.qualificationCount === 0 && diplomaTitle.trim().length >= 2 ? { kind: diplomaKind, title: diplomaTitle } : null,
        place: where.placeChanged ? where.place : null,
        formats: where.formats,
        travelModes: where.travelModes,
        departments: where.departments,
        radius: where.radius,
        school: where.school,
        hourPresets: initial.ruleCount === 0 ? presets : [],
        sessionPrice: parseEuros(sessionPrice),
        monthlyPrice: parseEuros(monthlyPrice),
        hidden: flags.hidden,
        skipped: flags.skipped,
      });
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        return;
      }
      setWhere((current) => ({ ...current, placeChanged: false }));
      if (next === "later") {
        toast.success(o.savedDraft);
        router.push("/pro");
        router.refresh();
        return;
      }
      if (gaps.length) {
        setShowGaps(true);
        toast.error(o.gaps(gaps.length));
        router.refresh();
        // wait for the red marks to be on screen, then bring the first one into view
        requestAnimationFrame(() => document.getElementById(GAP_ANCHORS[gaps[0]!])?.scrollIntoView({ behavior: "smooth", block: "center" }));
        return;
      }
      toast.success(o.saved);
      router.push("/pro/bienvenue?etape=documents");
      router.refresh();
    });
  };

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit("continue");
      }}
      className="space-y-10"
      data-testid="onboarding-profile"
    >
      <IconLegend />

      {/* ------------------------------------------------ who you are */}
      <div className="space-y-8">
        <div id="field-photo" className="scroll-mt-28" data-missing={missing("photo") ? "true" : undefined}>
          <div className={clsx("flex items-start gap-3 rounded-[24px] p-1", missing("photo") && "ring-1 ring-danger ring-offset-4 ring-offset-black")}>
            <div className="min-w-0 flex-1">
              <PhotoUploader userId={initial.userId} photoPath={initial.photoPath} name={`${firstName} ${lastName}`.trim()} mark={missing("photo") ? <MissingMark /> : null} />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {hidden("photo") ? <FieldTag>{t.pro.fields.hiddenTag}</FieldTag> : null}
              <EyeToggle hidden={hidden("photo")} onToggle={toggle("hidden", "photo")} testId="eye-photo" />
            </div>
          </div>
        </div>

        <div id="field-name" className="grid scroll-mt-28 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[15px] font-semibold text-ink">
              {o.lastName}
              {missing("last_name") ? <MissingMark /> : null}
            </span>
            <Input
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              maxLength={40}
              placeholder={o.lastNamePlaceholder}
              autoComplete="family-name"
              aria-invalid={missing("last_name")}
              data-testid="onboarding-last-name"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[15px] font-semibold text-ink">
              {o.firstName}
              {missing("first_name") ? <MissingMark /> : null}
            </span>
            <Input
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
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
          hidden={hidden("birth_date")}
          onHide={toggle("hidden", "birth_date")}
          skipped={skipped("birth_date")}
          onSkip={toggle("skipped", "birth_date")}
        >
          <Input type="date" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} min="1920-01-01" aria-label={o.birthDate} className="max-w-[220px]" autoComplete="bday" />
        </FieldGroup>

        <FieldGroup id="field-bio" label={o.bio} hint={o.bioHint} missing={missing("bio")} hidden={hidden("bio")} onHide={toggle("hidden", "bio")}>
          <Textarea
            rows={5}
            maxLength={ONBOARDING_BIO_MAX}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            placeholder={o.bioPlaceholder}
            aria-label={o.bio}
            aria-invalid={missing("bio")}
            data-testid="onboarding-bio"
          />
          <p className="mt-1.5 flex justify-between gap-3 text-[12.5px] text-muted">
            <span className={clsx(missing("bio") && "text-danger")}>{bioLeft > 0 ? o.bioMin(bioLeft) : ""}</span>
            <span className="tabular" data-testid="onboarding-bio-count">
              {o.bioCount(bio.length, ONBOARDING_BIO_MAX)}
            </span>
          </p>
        </FieldGroup>

        <label className="block">
          <span className="block text-[15px] font-semibold text-ink">{o.headline}</span>
          <span className="mt-0.5 block max-w-xl text-[13px] leading-snug text-muted">{o.headlineHint}</span>
          <Input value={headline} onChange={(event) => setHeadline(event.target.value)} maxLength={120} placeholder={o.headlinePlaceholder} className="mt-3" />
        </label>

        <div id="field-sports" className="scroll-mt-28" data-missing={missing("sports") ? "true" : undefined}>
          <p className="text-[15px] font-semibold text-ink">
            {o.sports}
            {missing("sports") ? <MissingMark /> : null}
          </p>
          <p className="mt-0.5 max-w-xl text-[13px] leading-snug text-muted">{o.sportsHint}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {sports.map((sport) => {
              const active = sportIds.includes(sport.id);
              return (
                <Chip
                  key={sport.id}
                  active={active}
                  onClick={() => setSportIds((current) => (active ? current.filter((id) => id !== sport.id) : current.length >= 10 ? current : [...current, sport.id]))}
                  data-testid={`onboarding-sport-${sport.slug}`}
                >
                  {active ? <Check size={14} strokeWidth={3} aria-hidden /> : <SportIcon icon={sport.icon} size={15} />}
                  {sport.name}
                </Chip>
              );
            })}
          </div>
        </div>
      </div>

      {/* ------------------------------------------------ parcours */}
      <Section title={t.pro.parcours.title}>
        <ParcoursEditor value={parcours} onChange={(patch) => setParcours((current) => ({ ...current, ...patch }))} flags={flags} onFlags={setFlags} />
        <div id="field-diploma" className="mt-8 scroll-mt-28" data-missing={missing("diploma") ? "true" : undefined}>
          <p className="text-[15px] font-semibold text-ink">
            {o.diploma}
            {missing("diploma") ? <MissingMark /> : null}
          </p>
          {initial.qualificationCount > 0 ? (
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-muted">
              <span className="inline-flex items-center gap-2 text-ink2">
                <Check size={15} strokeWidth={3} className="text-volt" aria-hidden />
                {o.diplomaKnown(initial.qualificationCount)}
              </span>
              <Link href="/pro/profil#qualifications" className="font-semibold text-ink underline underline-offset-4">
                {o.diplomaManage}
              </Link>
            </p>
          ) : (
            <>
              <p className="mt-0.5 max-w-xl text-[13px] leading-snug text-muted">{o.diplomaHint}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
                <Select value={diplomaKind} onChange={(event) => setDiplomaKind(event.target.value as QualificationKind)} aria-label={t.pro.profile.qualificationKind}>
                  {QUALIFICATION_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {t.common.qualificationKinds[kind]}
                    </option>
                  ))}
                </Select>
                <Input
                  value={diplomaTitle}
                  onChange={(event) => setDiplomaTitle(event.target.value)}
                  maxLength={160}
                  placeholder={o.diplomaTitlePlaceholder}
                  aria-label={t.pro.profile.qualificationTitle}
                  aria-invalid={missing("diploma")}
                  data-testid="onboarding-diploma"
                />
              </div>
            </>
          )}
        </div>
      </Section>

      {/* ------------------------------------------------ where */}
      <Section title={t.pro.where.title}>
        <p className="-mt-3 mb-7 max-w-xl text-[14px] leading-relaxed text-muted">{t.pro.where.text}</p>
        <WhereEditor
          value={where}
          onChange={(patch) => setWhere((current) => ({ ...current, ...patch }))}
          flags={flags}
          onFlags={setFlags}
          missing={(["city", "formats", "departments"] as const).filter((key) => missing(key))}
          cityInputId="onboarding-city"
        />
      </Section>

      {/* ------------------------------------------------ usual hours */}
      <Section title={o.hours} id="field-hours">
        {initial.ruleCount > 0 ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
            <span className="inline-flex items-center gap-2 text-ink2">
              <Check size={15} strokeWidth={3} className="text-volt" aria-hidden />
              {o.hoursKnown}
            </span>
            <Link href="/pro/agenda?vue=disponibilites" className="font-semibold text-ink underline underline-offset-4">
              {o.hoursManage}
            </Link>
          </p>
        ) : (
          <>
            <p className="-mt-3 mb-5 max-w-xl text-[14px] leading-relaxed text-muted">
              {o.hoursHint}
              {missing("hours") ? <MissingMark /> : null}
            </p>
            <div className={clsx("grid gap-2 sm:grid-cols-2", missing("hours") && "rounded-[22px] ring-1 ring-danger ring-offset-4 ring-offset-black")}>
              {HOUR_PRESET_KEYS.map((key) => {
                const active = presets.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPresets((current) => (active ? current.filter((item) => item !== key) : [...current, key]))}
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
          </>
        )}
      </Section>

      {/* ------------------------------------------------ prices */}
      <Section title={o.prices} id="field-prices">
        <div className="flex items-start gap-3">
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
            {(
              [
                { key: "session", value: sessionPrice, set: setSessionPrice, unit: o.perSession, placeholder: "45", invalid: missing("prices") },
                { key: "month", value: monthlyPrice, set: setMonthlyPrice, unit: o.perMonth, placeholder: "149", invalid: false },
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button type="submit" variant="accent" size="lg" iconRight={ArrowRight} loading={pending && mode === "continue"} disabled={pending} className="sm:min-w-[300px]" data-testid="onboarding-continue">
            {gaps.length ? o.finish : o.continue}
          </Button>
          <Button variant="ghost" size="lg" loading={pending && mode === "later"} disabled={pending} onClick={() => submit("later")} data-testid="onboarding-later">
            {o.later}
          </Button>
        </div>
      </div>
    </form>
  );
}
