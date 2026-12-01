import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, ChevronRight, FileCheck2, GraduationCap, Hourglass, IdCard, Lock, MessageSquareWarning, ShieldCheck, type LucideIcon } from "lucide-react";
import { SubmitProfileButton } from "@/components/pro/dashboard-actions";
import { DocumentUpload } from "@/components/pro/document-upload";
import { OnboardingProfile } from "@/components/pro/onboarding-profile";
import { PrecheckResumer } from "@/components/pro/precheck-resumer";
import { flagsFromRow, parcoursFromRow, splitName, whereFromRow } from "@/components/pro/profile-draft";
import { SapQuestion } from "@/components/pro/sap-question";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { requireCoach } from "@/lib/auth/session";
import { listSports } from "@/lib/data/coaches";
import { getChecklist, getOwnCoach, listCoachDocuments, listDocumentTypes } from "@/lib/data/pro";
import { CHECKLIST_KEYS, documentNeedsAction, isChecklistComplete, type ChecklistKey } from "@/lib/domain";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { DOCUMENT_TONES } from "@/lib/tones";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.onboarding.metaTitle };
}

const ONBOARDING_DOCUMENTS = ["identity", "diploma", "carte_pro", "insurance"] as const;
type OnboardingDocument = (typeof ONBOARDING_DOCUMENTS)[number];
const DOCUMENT_ICONS: Record<OnboardingDocument, LucideIcon> = { identity: IdCard, diploma: GraduationCap, carte_pro: BadgeCheck, insurance: ShieldCheck };

/** The two steps as two bars: the current one is volt. */
function Steps({ current, label }: { current: 1 | 2; label: string }) {
  return (
    <div>
      <p className="eyebrow text-volt">{label}</p>
      <div className="mt-3 flex gap-1.5" aria-hidden>
        {[1, 2].map((step) => (
          <span key={step} className={step <= current ? "h-1 w-12 rounded-full bg-volt" : "h-1 w-12 rounded-full bg-line2"} />
        ))}
      </div>
    </div>
  );
}

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ etape?: string }> }) {
  const user = await requireCoach("/pro/bienvenue");
  const [params, { t, locale }, coach, checklist] = await Promise.all([searchParams, getI18n(), getOwnCoach(user.id), getChecklist(user.id)]);
  if (!coach) return null;
  const status = coach.verification_status;
  // Once approved the same fields live in the settings; a suspended profile has nothing to fill in here.
  if (status === "approved" || status === "suspended") redirect("/pro/profil");
  const stage = status === "awaiting_review" ? "review" : params.etape === "documents" ? "documents" : "profile";
  const o = t.pro.onboarding;

  const reviewNote =
    (status === "changes_requested" || status === "rejected") && coach.review_note ? (
      <div className="mb-8 flex gap-3 rounded-[20px] bg-sand px-4 py-3.5 text-[14px] leading-relaxed" data-testid="review-note">
        <MessageSquareWarning size={18} className="mt-0.5 shrink-0 text-volt" aria-hidden />
        <div>
          <p className="font-semibold text-ink">{t.pro.dashboard.reviewNote}</p>
          <p className="mt-0.5 text-ink2">
            {coach.review_note in t.pro.dashboard.systemNotes ? t.pro.dashboard.systemNotes[coach.review_note as keyof typeof t.pro.dashboard.systemNotes] : coach.review_note}
          </p>
        </div>
      </div>
    ) : null;

  // ------------------------------------------------------------------ step 1
  if (stage === "profile") {
    const sports = await listSports();
    const services = [...coach.coach_services].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
    const name = splitName(coach.display_name || user.fullName);
    return (
      <div className="mx-auto max-w-[720px] pb-10">
        {reviewNote}
        <Steps current={1} label={o.step(1, 2)} />
        <h1 className="display mt-6 text-[36px] text-ink md:text-[52px]">{o.profile.title}</h1>
        <p className="mb-8 mt-3 max-w-xl text-[15.5px] leading-relaxed text-muted">{o.profile.text}</p>
        <OnboardingProfile
          initial={{
            userId: user.id,
            photoPath: coach.photo_path,
            firstName: name.firstName,
            lastName: name.lastName,
            birthDate: coach.birth_date ?? "",
            headline: coach.headline,
            bio: coach.bio,
            sportIds: coach.coach_sports.map((entry) => entry.sport_id),
            parcours: parcoursFromRow(coach),
            where: whereFromRow(coach),
            flags: flagsFromRow(coach),
            sessionPrice: services[0] ? services[0].price_cents / 100 : null,
            monthlyPrice: coach.monthly_price_cents == null ? null : coach.monthly_price_cents / 100,
            qualificationCount: coach.coach_qualifications.length,
            ruleCount: coach.availability_rules.length,
          }}
          sports={sports.map((sport) => ({ id: sport.id, slug: sport.slug, icon: sport.icon, name: localizedName(sport, locale) }))}
        />
        <p className="mt-6 text-[13.5px] text-muted">
          <Link href="/pro/bienvenue?etape=documents" className="inline-flex items-center gap-1 font-semibold text-ink2 underline-offset-4 hover:underline">
            {o.profile.skipToDocuments}
            <ChevronRight size={15} aria-hidden />
          </Link>
        </p>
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
  const sentCount = ONBOARDING_DOCUMENTS.filter(sent).length;

  // ------------------------------------------------------------------ « Vérification en cours »
  if (stage === "review") {
    const rows = [...ONBOARDING_DOCUMENTS.filter((code) => latest(code)), ...(latest("sap") ? (["sap"] as const) : [])];
    return (
      <div className="mx-auto max-w-[560px] pb-10 pt-4 text-center md:pt-10">
        <span className="animate-scale-in mx-auto flex h-[84px] w-[84px] items-center justify-center rounded-full bg-volt-soft text-volt ring-1 ring-inset ring-volt-line">
          <Hourglass size={34} aria-hidden />
        </span>
        <h1 className="display mt-7 text-[36px] text-ink md:text-[48px]">{o.review.title}</h1>
        <p className="mx-auto mt-3 max-w-md text-[15.5px] leading-relaxed text-muted">{o.review.text}</p>
        <p className="mx-auto mt-6 max-w-md rounded-[20px] bg-sand px-5 py-4 text-[14px] leading-relaxed text-ink2">{o.review.box}</p>

        <ul className="stagger mt-8 divide-y divide-line border-y border-line text-left" data-testid="review-documents">
          {rows.map((code) => {
            const document = latest(code)!;
            const type = typeOf(code);
            const Icon = code === "sap" ? FileCheck2 : DOCUMENT_ICONS[code];
            const done = document.status === "approved";
            return (
              <li key={code} className="flex items-center gap-3.5 py-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink2">
                  <Icon size={19} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">{code === "sap" ? (type ? localizedName(type, locale) : code) : o.documents.names[code]}</span>
                  <span className="block text-[13px] text-muted">{o.review.received}</span>
                </span>
                <Badge tone={done ? "success" : documentNeedsAction(document.status) ? "danger" : "outline"} size="sm">
                  {done || documentNeedsAction(document.status) ? t.common.documentStatus[document.status] : o.review.inProgress}
                </Badge>
              </li>
            );
          })}
        </ul>

        <p className="mx-auto mt-6 flex max-w-md items-start gap-2.5 text-left text-[13px] leading-relaxed text-muted">
          <Lock size={15} className="mt-0.5 shrink-0" aria-hidden />
          {o.review.realNote}
        </p>
        <div className="mt-8 flex flex-col items-center gap-2">
          <ButtonLink href="/pro" size="lg" iconRight={ArrowRight} data-testid="review-home">
            {o.review.home}
          </ButtonLink>
          <ButtonLink href="/pro/profil" variant="ghost">
            {o.review.edit}
          </ButtonLink>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------ step 2
  const d = o.documents;
  const complete = isChecklistComplete(checklist);
  const missingSteps = CHECKLIST_KEYS.filter((key: ChecklistKey) => key !== "documents" && !checklist[key]);
  const sapType = typeOf("sap");
  const sapDocument = latest("sap");

  return (
    <div className="mx-auto max-w-[720px] pb-10">
      <PrecheckResumer documentIds={documents.filter((document) => document.status === "precheck_pending").map((document) => document.id)} />
      {reviewNote}
      <Steps current={2} label={o.step(2, 2)} />
      <span className="mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-sand2 text-ink">
        <Lock size={22} aria-hidden />
      </span>
      <h1 className="display mt-5 text-[36px] text-ink md:text-[52px]">{d.title}</h1>
      <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-muted">{d.text}</p>

      <ul className="stagger mt-8 divide-y divide-line border-y border-line" data-testid="onboarding-documents">
        {ONBOARDING_DOCUMENTS.map((code) => {
          const type = typeOf(code);
          if (!type) return null;
          const document = latest(code);
          const Icon = DOCUMENT_ICONS[code];
          const isSent = sent(code);
          return (
            <li key={code} className="flex items-center gap-3.5 py-4" data-testid={`onboarding-doc-${code}`} data-sent={isSent ? "true" : "false"}>
              <span className={isSent ? "flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-volt text-black" : "flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink2"}>
                {isSent ? <Check size={20} strokeWidth={3} aria-hidden /> : <Icon size={20} aria-hidden />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[15.5px] font-semibold text-ink">{d.names[code]}</span>
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint">{type.is_required ? d.required : d.recommended}</span>
                </span>
                <span className="block text-[13px] text-muted">{document ? (isSent && document.status !== "approved" ? `${d.sent} · ${t.common.documentStatus[document.status]}` : t.common.documentStatus[document.status]) : d.hints[code]}</span>
              </span>
              <DocumentUpload userId={user.id} typeCode={code} typeName={localizedName(type, locale)} hasExpiry={type.has_expiry} variant="secondary" label={isSent ? d.replace : d.add} />
            </li>
          );
        })}
      </ul>

      {sapType ? (
        <div className="mt-8">
          <SapQuestion declared={coach.sap_declared}>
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
        {d.counter(sentCount, ONBOARDING_DOCUMENTS.length)}
      </p>

      {!complete && checklist.documents && missingSteps.length ? (
        <div className="mt-4 rounded-[20px] bg-sand px-5 py-4">
          <p className="text-[14px] font-semibold text-ink">{d.missingTitle}</p>
          <ul className="mt-2 space-y-1.5">
            {missingSteps.map((key) => (
              <li key={key}>
                <Link href="/pro/bienvenue" className="inline-flex items-center gap-2 text-[14px] text-ink2 underline-offset-4 hover:underline">
                  <ChevronRight size={15} className="text-volt" aria-hidden />
                  {t.pro.dashboard.checklist[key]}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        {complete ? (
          <SubmitProfileButton label={d.cta} variant="accent" />
        ) : (
          <Button size="lg" disabled data-testid="onboarding-submit-disabled">
            {checklist.documents ? d.cta : d.ctaDisabled}
          </Button>
        )}
        <ButtonLink href="/pro/bienvenue" variant="ghost" size="lg" icon={ArrowLeft}>
          {d.back}
        </ButtonLink>
      </div>
      <p className="mt-5 flex items-start gap-2.5 text-[13px] leading-relaxed text-muted">
        <Lock size={15} className="mt-0.5 shrink-0" aria-hidden />
        {d.privacy}
      </p>
    </div>
  );
}
