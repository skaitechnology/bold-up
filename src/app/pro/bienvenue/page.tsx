import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, Check, FileCheck2, GraduationCap, Hourglass, IdCard, Lock, MessageSquareWarning, ShieldCheck, type LucideIcon } from "lucide-react";
import { SubmitProfileButton } from "@/components/pro/dashboard-actions";
import { DocumentUpload } from "@/components/pro/document-upload";
import { OnboardingProfile } from "@/components/pro/onboarding-profile";
import { PrecheckResumer } from "@/components/pro/precheck-resumer";
import { RequirementTags } from "@/components/pro/controls";
import type { OnboardingDraft } from "@/components/pro/onboarding-draft";
import {
  ONBOARDING_STEP_PARAM,
  flagsFromRow,
  onboardingGaps,
  onboardingStatus,
  parcoursFromRow,
  presetsFromRules,
  splitName,
  stepToShow,
  whereFromRow,
  type OnboardingStatus,
  type OnboardingStep,
} from "@/components/pro/profile-draft";
import { SapQuestion } from "@/components/pro/sap-question";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { mustOnboard } from "@/lib/auth/destination";
import { requireCoach } from "@/lib/auth/session";
import { listSports } from "@/lib/data/coaches";
import { getChecklist, getOwnAccount, getOwnCoach, listCoachDocuments, listDocumentTypes } from "@/lib/data/pro";
import { documentNeedsAction } from "@/lib/domain";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { DOCUMENT_TONES } from "@/lib/tones";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.onboarding.metaTitle };
}

const ONBOARDING_DOCUMENTS = ["identity", "diploma", "carte_pro", "insurance", "registration"] as const;
type OnboardingDocument = (typeof ONBOARDING_DOCUMENTS)[number];
const DOCUMENT_ICONS: Record<OnboardingDocument, LucideIcon> = { identity: IdCard, diploma: GraduationCap, carte_pro: BadgeCheck, insurance: ShieldCheck, registration: Building2 };

const STEPS: OnboardingStep[] = ["profile", "documents", "review"];

/** The three steps, always visible: done, current, or still to come. */
function Steps({ current, open, done, labels, label }: { current: OnboardingStep; open: (step: OnboardingStep) => boolean; done: Record<OnboardingStep, boolean>; labels: Record<OnboardingStep, string>; label: string }) {
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label={label} data-testid="onboarding-steps">
      {STEPS.map((step, index) => {
        const active = step === current;
        const inner = (
          <>
            <span aria-hidden className={done[step] || active ? "block h-1 rounded-full bg-volt" : "block h-1 rounded-full bg-line2"} />
            <span className={active ? "mt-2.5 flex items-center gap-1.5 text-[13.5px] font-semibold text-ink" : "mt-2.5 flex items-center gap-1.5 text-[13.5px] text-muted"}>
              {done[step] && !active ? <Check size={14} strokeWidth={3} className="text-volt" aria-hidden /> : <span className="tabular">{index + 1}</span>}
              {labels[step]}
            </span>
          </>
        );
        return (
          <li key={step} data-step={step} data-done={done[step] ? "true" : "false"} aria-current={active ? "step" : undefined}>
            {open(step) && !active ? (
              <Link href={`/pro/bienvenue?etape=${ONBOARDING_STEP_PARAM[step]}`} className="press block pb-1">
                {inner}
              </Link>
            ) : (
              <span className="block pb-1">{inner}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function StatusChip({ status, label }: { status: OnboardingStatus; label: string }) {
  const tone = status === "refused" ? "border-danger text-danger" : status === "changes" ? "border-ink text-ink" : status === "approved" || status === "ready" ? "border-volt text-volt" : "border-line2 text-ink2";
  return (
    <span className={`mt-6 inline-flex h-8 items-center rounded-full border px-3.5 text-[13px] font-semibold ${tone}`} data-testid="onboarding-status" data-status={status}>
      {label}
    </span>
  );
}

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ etape?: string }> }) {
  const user = await requireCoach("/pro/bienvenue");
  const [params, { t, locale }, coach, checklist, account] = await Promise.all([searchParams, getI18n(), getOwnCoach(user.id), getChecklist(user.id), getOwnAccount(user.id)]);
  if (!coach) return null;
  const verification = coach.verification_status!;
  // Once verified, the same fields live in the settings.
  if (!mustOnboard({ verification_status: verification, verified_at: coach.verified_at })) redirect("/pro/profil");
  const o = t.pro.onboarding;

  // ------------------------------------------------------------------ what is saved, and what is missing
  const services = [...coach.coach_services].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  const qualification = [...coach.coach_qualifications].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
  const name = splitName(coach.display_name || user.fullName);
  const presets = presetsFromRules(coach.availability_rules);
  const saved: OnboardingDraft = {
    firstName: name.firstName,
    lastName: name.lastName,
    birthDate: coach.birth_date ?? "",
    phone: account?.phone ?? "",
    address: account?.address ?? "",
    postalCode: account?.postal_code ?? "",
    addressCity: account?.city ?? "",
    headline: coach.headline ?? "",
    bio: coach.bio ?? "",
    sportIds: coach.coach_sports.map((entry) => entry.sport_id),
    years: coach.years_experience == null ? "" : String(coach.years_experience),
    experience: coach.experience ?? "",
    parcours: parcoursFromRow(coach),
    where: whereFromRow(coach),
    flags: flagsFromRow(coach),
    diplomaKind: qualification?.kind ?? "bpjeps",
    diplomaTitle: qualification?.title ?? "",
    presets: presets ?? [],
    sessionPrice: services[0] ? String(services[0].price_cents / 100) : "",
    monthlyPrice: coach.monthly_price_cents == null ? "" : String(coach.monthly_price_cents / 100),
  };
  const gaps = onboardingGaps({
    hasPhoto: Boolean(coach.photo_path),
    firstName: saved.firstName,
    lastName: saved.lastName,
    birthDate: saved.birthDate,
    phone: saved.phone,
    address: saved.address,
    postalCode: saved.postalCode,
    addressCity: saved.addressCity,
    bio: saved.bio,
    sports: saved.sportIds,
    years: saved.years,
    hasDiploma: Boolean(qualification),
    hasCity: Boolean(saved.where.place),
    formats: saved.where.formats,
    departments: saved.where.departments,
    hasHours: coach.availability_rules.length > 0,
    sessionPrice: services[0] ? services[0].price_cents / 100 : null,
  });
  const done = { profile: gaps.length === 0 && checklist.identity && checklist.services, documents: checklist.documents };
  const step = stepToShow(params.etape, verification, done);
  // The address always names the step: saving a draft re-renders this page and must not jump ahead.
  if (params.etape !== ONBOARDING_STEP_PARAM[step]) redirect(`/pro/bienvenue?etape=${ONBOARDING_STEP_PARAM[step]}`);
  const status = onboardingStatus(verification, done);

  const note = coach.review_note && coach.review_note in t.pro.dashboard.systemNotes ? t.pro.dashboard.systemNotes[coach.review_note as keyof typeof t.pro.dashboard.systemNotes] : coach.review_note;
  const top = (
    <>
      <Steps
        current={step}
        open={(target) => stepToShow(ONBOARDING_STEP_PARAM[target], verification, done) === target}
        done={verification === "awaiting_review" ? { profile: true, documents: true, review: false } : { ...done, review: false }}
        labels={o.steps}
        label={o.step(STEPS.indexOf(step) + 1, STEPS.length)}
      />
      <StatusChip status={status} label={o.statuses[status]} />
      {(status === "changes" || status === "refused") && verification !== "suspended" ? (
        <div className="mt-4 flex gap-3 rounded-[20px] bg-sand px-4 py-3.5 text-[14px] leading-relaxed" data-testid="review-note">
          <MessageSquareWarning size={18} className="mt-0.5 shrink-0 text-volt" aria-hidden />
          <div>
            <p className="font-semibold text-ink">{status === "refused" ? o.review.refusedTitle : o.review.changesTitle}</p>
            <p className="mt-0.5 text-ink2">{note || t.pro.dashboard.status[verification === "rejected" ? "rejected" : "changes_requested"].text}</p>
          </div>
        </div>
      ) : null}
    </>
  );

  // ------------------------------------------------------------------ step 1
  if (step === "profile") {
    const sports = await listSports();
    return (
      <div className="mx-auto max-w-[720px] pb-10">
        {top}
        <h1 className="display mt-6 text-[36px] text-ink md:text-[52px]">{o.profile.title}</h1>
        <p className="mb-8 mt-3 max-w-xl text-[15.5px] leading-relaxed text-muted">{o.profile.text}</p>
        <OnboardingProfile
          userId={user.id}
          email={user.email}
          photoPath={coach.photo_path}
          rules={coach.availability_rules}
          customHours={presets === null}
          saved={saved}
          sports={sports.map((sport) => ({ id: sport.id, slug: sport.slug, icon: sport.icon, name: localizedName(sport, locale) }))}
        />
      </div>
    );
  }

  const [types, documents] = await Promise.all([listDocumentTypes(), listCoachDocuments(user.id)]);
  const typeOf = (code: string) => types.find((type) => type.code === code);
  // the most recent file of each type (the list is newest first)
  const latest = (code: string) => documents.find((document) => document.type_code === code) ?? null;
  const sent = (code: string) => {
    const document = latest(code);
    return Boolean(document) && !documentNeedsAction(document!.status);
  };

  // ------------------------------------------------------------------ step 2
  if (step === "documents") {
    const d = o.documents;
    const sapType = typeOf("sap");
    const sapDocument = latest("sap");
    return (
      <div className="mx-auto max-w-[720px] pb-10">
        <PrecheckResumer documentIds={documents.filter((document) => document.status === "precheck_pending").map((document) => document.id)} />
        {top}
        <h1 className="display mt-6 text-[36px] text-ink md:text-[52px]">{d.title}</h1>
        <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-muted">{d.text}</p>
        <p className="mt-4 flex items-center gap-2 text-[13px] text-muted">
          <Lock size={14} className="shrink-0" aria-hidden />
          {d.privacy}
        </p>

        <ul className="stagger mt-8 divide-y divide-line border-y border-line" data-testid="onboarding-documents">
          {ONBOARDING_DOCUMENTS.map((code) => {
            const type = typeOf(code);
            if (!type) return null;
            const document = latest(code);
            const Icon = DOCUMENT_ICONS[code];
            const isSent = sent(code);
            return (
              <li key={code} className="flex items-center gap-3.5 py-4" data-testid={`onboarding-doc-${code}`} data-sent={isSent ? "true" : "false"}>
                <span className={isSent ? "animate-pop flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-volt text-black" : "flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink2"}>
                  {isSent ? <Check size={20} strokeWidth={3} aria-hidden /> : <Icon size={20} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15.5px] font-semibold text-ink">{d.names[code]}</span>
                  <RequirementTags kinds={[type.is_required ? "required" : "optional", "private"]} />
                  <span className="mt-0.5 block text-[13px] text-muted">{document ? t.common.documentStatus[document.status] : d.hints[code]}</span>
                </span>
                <DocumentUpload userId={user.id} typeCode={code} typeName={localizedName(type, locale)} hasExpiry={type.has_expiry} variant="secondary" label={isSent ? d.replace : d.add} />
              </li>
            );
          })}
        </ul>

        {sapType ? (
          <div className="mt-8">
            <SapQuestion declared={Boolean(coach.sap_declared)}>
              <div className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line2 px-4 py-3" data-testid="onboarding-doc-sap">
                <span className="min-w-0 flex-1 basis-[160px] text-[14.5px] font-semibold text-ink">{localizedName(sapType, locale)}</span>
                {sapDocument ? (
                  <Badge tone={DOCUMENT_TONES[sapDocument.status]} size="sm">
                    {t.common.documentStatus[sapDocument.status]}
                  </Badge>
                ) : null}
                <DocumentUpload userId={user.id} typeCode="sap" typeName={localizedName(sapType, locale)} hasExpiry={sapType.has_expiry} variant="secondary" label={sapDocument ? d.replace : d.add} />
              </div>
            </SapQuestion>
          </div>
        ) : null}

        <p className="mt-8 text-[14px] font-semibold tabular text-ink" data-testid="onboarding-doc-count">
          {d.counter(ONBOARDING_DOCUMENTS.filter(sent).length, ONBOARDING_DOCUMENTS.length)}
        </p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          {done.documents ? (
            <ButtonLink href="/pro/bienvenue?etape=validation" variant="accent" size="lg" iconRight={ArrowRight} data-testid="onboarding-to-review">
              {d.next}
            </ButtonLink>
          ) : (
            <Button size="lg" disabled data-testid="onboarding-submit-disabled">
              {d.ctaDisabled}
            </Button>
          )}
          <ButtonLink href="/pro/bienvenue?etape=profil" variant="ghost" size="lg" icon={ArrowLeft}>
            {d.back}
          </ButtonLink>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------ step 3, before sending
  const r = o.review;
  if (status === "ready" || status === "changes" || (status === "refused" && verification !== "suspended")) {
    const lines = [
      { key: "profile", label: r.profileDone, edit: r.editProfile },
      { key: "documents", label: r.documentsDone, edit: r.editDocuments },
    ] as const;
    return (
      <div className="mx-auto max-w-[720px] pb-10">
        {top}
        <h1 className="display mt-6 text-[36px] text-ink md:text-[52px]">{r.sendTitle}</h1>
        <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-muted">{r.sendText}</p>
        <ul className="stagger mt-8 divide-y divide-line border-y border-line">
          {lines.map((line) => (
            <li key={line.key} className="flex flex-wrap items-center gap-x-3.5 gap-y-1 py-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-volt text-black">
                <Check size={17} strokeWidth={3} aria-hidden />
              </span>
              <span className="min-w-0 flex-1 text-[15.5px] font-semibold text-ink">{line.label}</span>
              <Link href={`/pro/bienvenue?etape=${ONBOARDING_STEP_PARAM[line.key]}`} className="inline-flex min-h-11 items-center text-[14px] font-semibold text-ink2 underline underline-offset-4 hover:text-ink">
                {line.edit}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-6 flex items-start gap-2.5 text-[13.5px] leading-relaxed text-muted">
          <Lock size={15} className="mt-0.5 shrink-0" aria-hidden />
          {r.private}
        </p>
        <div className="mt-8">
          <SubmitProfileButton label={o.documents.cta} variant="accent" />
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------ step 3, waiting for the team
  const suspended = verification === "suspended";
  const rows = [...ONBOARDING_DOCUMENTS.filter((code) => latest(code)), ...(latest("sap") ? (["sap"] as const) : [])];
  return (
    <div className="mx-auto max-w-[720px] pb-10">
      {top}
      <div className="mx-auto max-w-[560px] pt-8 text-center">
        <span className="animate-scale-in mx-auto flex h-[84px] w-[84px] items-center justify-center rounded-full bg-volt-soft text-volt ring-1 ring-inset ring-volt-line">
          <Hourglass size={34} aria-hidden />
        </span>
        <h1 className="display mt-7 text-[36px] text-ink md:text-[48px]">{suspended ? r.suspendedTitle : r.title}</h1>
        <p className="mx-auto mt-3 max-w-md text-[15.5px] leading-relaxed text-muted">{suspended ? r.suspendedText : r.text}</p>
        <ul className="stagger mt-8 divide-y divide-line border-y border-line text-left" data-testid="review-documents">
          {rows.map((code) => {
            const document = latest(code)!;
            const type = typeOf(code);
            const Icon = code === "sap" ? FileCheck2 : DOCUMENT_ICONS[code];
            const approved = document.status === "approved";
            return (
              <li key={code} className="flex items-center gap-3.5 py-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink2">
                  <Icon size={19} aria-hidden />
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">{code === "sap" ? (type ? localizedName(type, locale) : code) : o.documents.names[code]}</span>
                <Badge tone={approved ? "success" : documentNeedsAction(document.status) ? "danger" : "outline"} size="sm">
                  {approved || documentNeedsAction(document.status) ? t.common.documentStatus[document.status] : r.inProgress}
                </Badge>
              </li>
            );
          })}
        </ul>
        <p className="mx-auto mt-6 flex max-w-md items-start gap-2.5 text-left text-[13px] leading-relaxed text-muted">
          <Lock size={15} className="mt-0.5 shrink-0" aria-hidden />
          {r.private}
        </p>
        <ButtonLink href="/pro/documents" variant="secondary" className="mt-8">
          {r.editDocuments}
        </ButtonLink>
      </div>
    </div>
  );
}
