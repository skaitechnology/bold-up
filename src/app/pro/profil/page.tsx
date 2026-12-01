import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Camera, Check, CheckCheck, ChevronRight, Eye, FileCheck2, GraduationCap, Info, Lock, ShieldCheck, Sparkles, Star } from "lucide-react";
import type { ReactNode } from "react";
import { SportIcon } from "@/components/brand/sport-icon";
import { CoachPortrait } from "@/components/coach/coach-portrait";
import { ContactRows, DeleteAccountRow, ExportRow, HelpRow, LanguageRow, LogoutRow, PasswordRow, PlannedRow } from "@/components/pro/account-settings";
import { DeleteButton } from "@/components/pro/delete-button";
import { DocumentUpload } from "@/components/pro/document-upload";
import { MoneyBars } from "@/components/pro/money-bars";
import { ParcoursForm } from "@/components/pro/parcours-form";
import { flagsFromRow, parcoursFromRow, whereFromRow } from "@/components/pro/profile-draft";
import { RevenueExplorer, type ExplorerDay } from "@/components/pro/revenue-explorer";
import { ServicesEditor } from "@/components/pro/services-editor";
import { readNotificationPrefs, readSocials } from "@/components/pro/settings";
import { IdentityFields, NotificationPrefs, PackageForm, PolicyForm, SettingLine, SocialsBar, SocialsForm, ToggleSetting } from "@/components/pro/settings-controls";
import { dailyFigures, explorerWindow, isCarriedOut, monthFigures, monthlyFigures, recentTransactions, type StatSession } from "@/components/pro/stats";
import { WhereForm } from "@/components/pro/where-form";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ChoiceChip, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Avatar } from "@/components/ui/misc";
import { CountUp, Meter } from "@/components/ui/motion";
import { SegmentedControl } from "@/components/ui/segmented";
import { addQualificationAction, deleteQualificationAction, saveCoachingAction, saveIdentityAction, setPricesShownAction, setSapDeclaredAction, setVisibilityAction } from "@/lib/actions/pro";
import { requireCoach } from "@/lib/auth/session";
import { listBookings } from "@/lib/data/bookings";
import { listSports } from "@/lib/data/coaches";
import { getOwnAccount, getOwnCoach, listCoachDocuments, listDaysOff, listDocumentTypes } from "@/lib/data/pro";
import { demoPayout } from "@/lib/demo/pro";
import { FORMATS, LEVELS, QUALIFICATION_KINDS, arePricesHidden, coachPlan, documentNeedsAction, estimateNetCents, hasApprovedSap, type QualificationKind } from "@/lib/domain";
import { addDaysToKey, formatDate, formatDateKey, formatPrice, formatTime, parisDateKey } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { intlLocale } from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n/server";
import { DOCUMENT_TONES } from "@/lib/tones";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.settings.title };
}

function Section({ id, title, text, children }: { id?: string; title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-36 border-t border-line pt-10 lg:scroll-mt-24">
      <h2 className="display text-[26px] text-ink md:text-[32px]">{title}</h2>
      {text ? <p className="mt-2.5 max-w-2xl text-[14.5px] leading-relaxed text-muted">{text}</p> : null}
      <div className="mt-7">{children}</div>
    </section>
  );
}

function Sub({ id, title, text, children }: { id?: string; title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-36 lg:scroll-mt-24">
      <h3 className="eyebrow text-muted">{title}</h3>
      {text ? <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">{text}</p> : null}
      <div className="mt-3">{children}</div>
    </div>
  );
}

const DOCUMENT_ROWS = ["identity", "diploma", "carte_pro", "insurance"];

export default async function ProProfilePage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const user = await requireCoach("/pro/profil");
  const [params, { t, locale }, coach, documents] = await Promise.all([searchParams, getI18n(), getOwnCoach(user.id), listCoachDocuments(user.id)]);
  if (!coach) return null;
  const s = t.pro.settings;
  const view = params.vue === "revenus" ? "revenue" : "settings";
  const approved = coach.verification_status === "approved";
  const sapApproved = hasApprovedSap(documents);
  const sapDocument = documents.find((document) => document.type_code === "sap") ?? null;
  const socials = readSocials(coach.socials, coach.instagram);
  const plan = coachPlan(coach.plan);
  const todayKey = parisDateKey(new Date());

  return (
    <div>
      {/* ------------------------------------------------ who the coach is, as athletes see it */}
      <header>
        <h1 className="eyebrow text-muted">{s.title}</h1>
        <div className="mt-4 flex items-center gap-4 md:gap-6">
          <div className="relative shrink-0">
            <div className="h-[88px] w-[72px] overflow-hidden rounded-[22px] bg-sand2 md:h-[116px] md:w-[94px]">
              <CoachPortrait photoPath={coach.photo_path} name={coach.display_name || "·"} eager className="grayscale" />
            </div>
            <a href="/pro/profil#identite" aria-label={s.changePhoto} title={s.changePhoto} className="press absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-sand2 text-ink ring-2 ring-black hover:bg-line2">
              <Camera size={14} aria-hidden />
            </a>
            {approved ? (
              <span className="absolute -bottom-1.5 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-volt text-black ring-2 ring-black" role="img" aria-label={sapApproved ? s.doubleVerified : s.verified} title={sapApproved ? s.doubleVerified : s.verified}>
                {sapApproved ? <CheckCheck size={15} strokeWidth={2.8} aria-hidden /> : <Check size={15} strokeWidth={3.2} aria-hidden />}
              </span>
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="display break-words text-[27px] text-ink md:text-[46px]" data-testid="profile-name">
              {coach.display_name}
            </p>
            <p className="mt-1 truncate text-[14px] text-muted md:text-[15.5px]">{coach.headline || coach.city || t.common.verificationStatus[coach.verification_status]}</p>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {approved ? (
                <Badge tone="gold" icon={ShieldCheck} size="sm">
                  {s.verified}
                </Badge>
              ) : (
                <Badge tone="outline" size="sm">
                  {t.common.verificationStatus[coach.verification_status]}
                </Badge>
              )}
              {sapApproved ? (
                <Badge tone="gold" icon={CheckCheck} size="sm" data-testid="sap-badge">
                  {s.sapBadge}
                </Badge>
              ) : coach.sap_declared && sapDocument && !documentNeedsAction(sapDocument.status) ? (
                <Badge tone="outline" size="sm">
                  {s.sapPending}
                </Badge>
              ) : null}
              {coach.is_demo ? <DemoBadge label={t.common.demo} /> : null}
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <SocialsBar socials={socials} hidden={coach.socials_hidden} />
          <ButtonLink href={`/coach/${coach.slug}`} variant="secondary" size="sm" icon={Eye} data-testid="preview-profile">
            {s.preview}
          </ButtonLink>
        </div>
        <SegmentedControl
          className="mt-6 w-full sm:w-[420px]"
          label={s.tabsLabel}
          value={view}
          options={[
            { value: "settings", label: s.tabSettings, href: "/pro/profil", testId: "tab-settings" },
            { value: "revenue", label: s.tabRevenue, href: "/pro/profil?vue=revenus", testId: "tab-revenue" },
          ]}
        />
      </header>

      {view === "settings" ? (
        <SettingsView userId={user.id} />
      ) : (
        <RevenueView userId={user.id} todayKey={todayKey} planName={plan.name} planLine={`${formatPrice(plan.priceCents, locale)}${s.plan.perMonth} · ${plan.description[locale]}`} />
      )}
    </div>
  );
}

// ================================================================== Paramètres

async function SettingsView({ userId }: { userId: string }) {
  const [{ t, locale }, coach, sports, documents, types, account] = await Promise.all([getI18n(), getOwnCoach(userId), listSports(), listCoachDocuments(userId), listDocumentTypes(), getOwnAccount(userId)]);
  if (!coach) return null;
  const s = t.pro.settings;
  const p = t.pro.profile;
  const approved = coach.verification_status === "approved";
  const flags = flagsFromRow(coach);
  const selectedSports = new Set(coach.coach_sports.map((entry) => entry.sport_id));
  const services = [...coach.coach_services].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  const qualifications = [...coach.coach_qualifications].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const plan = coachPlan(coach.plan);
  const todayKey = parisDateKey(new Date());
  const renewLimit = addDaysToKey(todayKey, 120);
  const typeOf = (code: string) => types.find((type) => type.code === code);
  const latest = (code: string) => documents.find((document) => document.type_code === code) ?? null;
  const documentCodes = [...DOCUMENT_ROWS, ...new Set(documents.map((document) => document.type_code).filter((code) => !DOCUMENT_ROWS.includes(code) && code !== "sap"))];
  const sapType = typeOf("sap");
  const sapDocument = latest("sap");
  const sapState = !coach.sap_declared ? s.sap.off : !sapDocument ? s.sap.missing : sapDocument.status === "approved" ? s.sap.approved : documentNeedsAction(sapDocument.status) ? s.sap.refused : s.sap.pending;
  const nav = [
    { id: "identite", label: s.nav.identity },
    { id: "parcours", label: s.nav.parcours },
    { id: "lieu", label: s.nav.where },
    { id: "prestations", label: s.nav.prices },
    { id: "annulation", label: s.nav.policy },
    { id: "qualifications", label: s.nav.documents },
    { id: "compte", label: s.nav.account },
  ];

  return (
    <div className="mt-2">
      <nav aria-label={s.jump} className="no-scrollbar sticky top-[60px] z-20 -mx-5 flex gap-2 overflow-x-auto border-b border-line bg-black/90 px-5 py-3 backdrop-blur-xl md:-mx-10 md:px-10 lg:top-0 lg:-mx-12 lg:px-12">
        {nav.map((item) => (
          <a key={item.id} href={`#${item.id}`} className="press inline-flex h-9 shrink-0 items-center rounded-full border border-line2 px-4 text-[13px] font-medium text-ink2 hover:border-ink hover:text-ink">
            {item.label}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-14">
        {/* ------------------------------------------------ public information */}
        <section id="identite" className="scroll-mt-36 lg:scroll-mt-24">
          <h2 className="display text-[26px] text-ink md:text-[32px]">{s.identity.title}</h2>
          <p className="mt-2.5 max-w-2xl text-[14.5px] leading-relaxed text-muted">{s.identity.text}</p>
          <ActionForm action={saveIdentityAction} className="mt-7" data-testid="identity-form">
            <IdentityFields
              userId={userId}
              photoPath={coach.photo_path}
              displayName={coach.display_name}
              headline={coach.headline}
              birthDate={coach.birth_date ?? ""}
              bio={coach.bio}
              hidden={flags.hidden}
              skipped={flags.skipped}
            />
            <SubmitButton className="mt-6" data-testid="identity-save">
              {t.common.actions.save}
            </SubmitButton>
          </ActionForm>
        </section>

        {/* ------------------------------------------------ disciplines, then parcours */}
        <Section id="coaching" title={s.disciplines.title} text={p.coachingText}>
          <ActionForm action={saveCoachingAction} className="space-y-7" data-testid="coaching-form">
            <fieldset>
              <legend className="text-[15px] font-semibold text-ink">{s.disciplines.sports}</legend>
              <p className="mt-0.5 text-[13px] text-muted">{p.sportsHint}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {sports.map((sport) => (
                  <ChoiceChip key={sport.id} name="sports" value={sport.id} defaultChecked={selectedSports.has(sport.id)}>
                    <SportIcon icon={sport.icon} size={15} />
                    <span data-sport={sport.slug}>{localizedName(sport, locale)}</span>
                  </ChoiceChip>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-7 md:grid-cols-2">
              <fieldset>
                <legend className="mb-3 text-[15px] font-semibold text-ink">{p.levels}</legend>
                <div className="flex flex-wrap gap-2">
                  {LEVELS.map((level) => (
                    <ChoiceChip key={level} name="levels" value={level} defaultChecked={coach.levels.includes(level)}>
                      {t.common.levels[level]}
                    </ChoiceChip>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-3 text-[15px] font-semibold text-ink">{p.formats}</legend>
                <div className="flex flex-wrap gap-2">
                  {FORMATS.map((format) => (
                    <ChoiceChip key={format} name="formats" value={format} defaultChecked={coach.formats.includes(format)}>
                      {t.common.formats[format]}
                    </ChoiceChip>
                  ))}
                </div>
              </fieldset>
            </div>
            <Field label={p.yearsExperience} optional={t.common.optional} className="max-w-[220px]">
              <Input name="years_experience" type="number" inputMode="numeric" min={0} max={60} defaultValue={coach.years_experience ?? ""} />
            </Field>
            <Field label={p.experience} optional={t.common.optional}>
              <Textarea name="experience" rows={5} maxLength={2000} defaultValue={coach.experience} placeholder={p.experiencePlaceholder} />
            </Field>
            <SubmitButton variant="secondary" data-testid="coaching-save">
              {t.common.actions.save}
            </SubmitButton>
          </ActionForm>
        </Section>

        <Section id="parcours" title={t.pro.parcours.settingsTitle} text={t.pro.parcours.intro}>
          <ParcoursForm initial={parcoursFromRow(coach)} initialFlags={flags} />
        </Section>

        {/* ------------------------------------------------ where */}
        <Section id="lieu" title={t.pro.where.title} text={t.pro.where.text}>
          <WhereForm initial={whereFromRow(coach)} initialFlags={flags} />
        </Section>

        {/* ------------------------------------------------ prices */}
        <Section id="prestations" title={s.prices.title}>
          <div className="space-y-10">
            <Sub title={s.prices.sessions} text={s.prices.sessionsText}>
              <ServicesEditor services={services} />
            </Sub>
            <Sub title={s.prices.package} text={s.prices.packageText}>
              <PackageForm priceCents={coach.monthly_price_cents} sessions={coach.monthly_sessions} />
            </Sub>
            <div className="border-y border-line">
              <ToggleSetting
                label={s.prices.show}
                checked={!arePricesHidden(coach)}
                action={setPricesShownAction}
                on={s.prices.shown}
                off={s.prices.hidden}
                toastOn={s.prices.shownToast}
                toastOff={s.prices.hiddenToast}
                testId="prices-shown"
              />
            </div>
          </div>
        </Section>

        {/* ------------------------------------------------ cancellation policy (real) and the imprint (demo) */}
        <Section id="annulation" title={s.policy.title} text={s.policy.text}>
          <PolicyForm freeHours={coach.cancel_free_hours} feePct={coach.cancel_fee_pct} />
          <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-muted">{s.policy.imprintNote}</p>
          <p className="mt-3 flex max-w-2xl items-start gap-2.5 text-[12.5px] leading-relaxed text-muted">
            <DemoBadge label={t.common.demo} className="mt-0.5 shrink-0" />
            {s.policy.demoNote}
          </p>
        </Section>

        {/* ------------------------------------------------ qualifications and documents, with their real statuses */}
        <Section id="qualifications" title={s.documents.title} text={s.documents.text}>
          <div className="space-y-10">
            <Sub title={s.documents.qualifications} text={p.qualificationsText}>
              {approved ? (
                <p className="mb-4 flex items-start gap-2.5 rounded-[18px] bg-sand px-4 py-3 text-[13.5px] leading-relaxed text-ink2">
                  <Info size={16} className="mt-0.5 shrink-0 text-volt" aria-hidden />
                  {p.reviewWarning}
                </p>
              ) : null}
              {qualifications.length === 0 ? (
                <p className="text-[14.5px] text-muted">{p.qualificationEmpty}</p>
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {qualifications.map((qualification) => {
                    const verified = qualification.status === "verified";
                    return (
                      <li key={qualification.id} className="flex items-center gap-3.5 py-3.5" data-testid="qualification-row">
                        <span className={verified ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-volt-soft text-volt" : "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand2 text-muted"}>
                          {verified ? <ShieldCheck size={18} aria-hidden /> : <GraduationCap size={18} aria-hidden />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold text-ink">{qualification.title}</span>
                          <span className="block text-[13px] text-muted">
                            {[t.common.qualificationKinds[qualification.kind as QualificationKind], qualification.issuer, qualification.year_obtained].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <Badge tone={verified ? "gold" : "outline"} size="sm">
                          {verified ? p.qualificationVerified : p.qualificationDeclared}
                        </Badge>
                        <DeleteButton action={deleteQualificationAction} id={qualification.id} label={`${t.common.actions.delete} — ${qualification.title}`} success={p.qualificationDeleted} />
                      </li>
                    );
                  })}
                </ul>
              )}
              <ActionForm action={addQualificationAction} resetOnSuccess className="mt-6 rounded-[24px] bg-sand p-5" data-testid="qualification-form">
                <p className="text-[14.5px] font-semibold text-ink">{p.qualificationAdd}</p>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <Field label={p.qualificationKind}>
                    <Select name="kind" defaultValue="bpjeps">
                      {QUALIFICATION_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {t.common.qualificationKinds[kind]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={p.qualificationTitle}>
                    <Input name="title" required minLength={2} maxLength={160} placeholder={p.qualificationTitlePlaceholder} />
                  </Field>
                  <Field label={p.qualificationIssuer} optional={t.common.optional}>
                    <Input name="issuer" maxLength={120} placeholder={p.qualificationIssuerPlaceholder} />
                  </Field>
                  <Field label={p.qualificationYear} optional={t.common.optional}>
                    <Input name="year_obtained" type="number" inputMode="numeric" min={1960} max={new Date().getFullYear()} placeholder="2021" />
                  </Field>
                </div>
                <SubmitButton variant="secondary" className="mt-4" data-testid="qualification-add">
                  {t.common.actions.add}
                </SubmitButton>
              </ActionForm>
            </Sub>

            <Sub id="documents" title={s.documents.files}>
              <ul className="divide-y divide-line border-y border-line" data-testid="settings-documents">
                {documentCodes.map((code) => {
                  const type = typeOf(code);
                  if (!type) return null;
                  const document = latest(code);
                  const renew = document?.status === "approved" && document.expires_on != null && document.expires_on <= renewLimit;
                  const value = !document
                    ? s.documents.missing
                    : (renew || document.status === "expired") && document.expires_on
                      ? s.documents.renewBefore(formatDate(`${document.expires_on}T12:00:00Z`, locale))
                      : document.status === "approved" && document.reviewed_at
                        ? s.documents.checkedOn(formatDate(document.reviewed_at, locale))
                        : s.documents.sentOn(formatDate(document.created_at, locale));
                  return (
                    <li key={code}>
                      <Link href="/pro/documents" className="press block rounded-xl hover:bg-paper" data-testid={`settings-doc-${code}`} data-status={document?.status ?? "missing"}>
                        <SettingLine
                          label={localizedName(type, locale)}
                          value={value}
                          right={
                            <span className="flex shrink-0 items-center gap-2">
                              {document ? (
                                <Badge tone={renew ? "outline" : DOCUMENT_TONES[document.status]} size="sm">
                                  {renew ? s.documents.renewSoon : t.common.documentStatus[document.status]}
                                </Badge>
                              ) : null}
                              <ChevronRight size={17} aria-hidden className="text-faint" />
                            </span>
                          }
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <ButtonLink href="/pro/documents" variant="secondary" size="sm" icon={FileCheck2} className="mt-4">
                {s.documents.manage}
              </ButtonLink>
            </Sub>

            {/* SAP: a declaration here, the badge only after an administrator approved the document */}
            <Sub id="sap" title={s.sap.title}>
              <div className="border-y border-line">
                <ToggleSetting label={s.sap.label} checked={coach.sap_declared} action={setSapDeclaredAction} on={sapState} off={s.sap.off} toastOn={s.sap.onToast} toastOff={s.sap.offToast} testId="sap-declared" />
              </div>
              {coach.sap_declared && sapType ? (
                <div className="mt-4 flex flex-wrap items-center gap-3" data-testid="settings-doc-sap" data-status={sapDocument?.status ?? "missing"}>
                  {sapDocument ? (
                    <Badge tone={DOCUMENT_TONES[sapDocument.status]} size="sm">
                      {t.common.documentStatus[sapDocument.status]}
                    </Badge>
                  ) : null}
                  <DocumentUpload userId={userId} typeCode="sap" typeName={localizedName(sapType, locale)} hasExpiry={sapType.has_expiry} variant="secondary" label={sapDocument ? s.sap.replace : s.sap.upload} />
                </div>
              ) : null}
              <p className="mt-4 flex max-w-2xl items-start gap-2.5 rounded-[18px] bg-sand px-4 py-3.5 text-[13.5px] leading-relaxed text-ink2">
                <CheckCheck size={17} className="mt-0.5 shrink-0 text-volt" aria-hidden />
                {s.sap.note}
              </p>
            </Sub>
          </div>
        </Section>

        {/* ------------------------------------------------ social networks */}
        <Section id="reseaux" title={s.socials.title} text={s.socials.text}>
          <SocialsForm socials={readSocials(coach.socials, coach.instagram)} website={coach.website ?? ""} />
        </Section>

        {/* ------------------------------------------------ live map visibility, then the plan */}
        <Section id="visibilite" title={s.visibility.title}>
          <div className="border-y border-line">
            <ToggleSetting
              label={s.visibility.label}
              checked={approved && coach.is_published}
              action={setVisibilityAction}
              on={s.visibility.on}
              off={s.visibility.off}
              toastOn={s.visibility.onToast}
              toastOff={s.visibility.offToast}
              locked={approved ? undefined : s.visibility.locked}
              testId="visibility"
            />
          </div>
          <Link href="/pro/abonnement" className="press mt-8 flex items-center gap-4 rounded-[24px] bg-sand p-5 hover:bg-sand2" data-testid="plan-box">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-volt-soft text-volt">
              <Star size={20} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold text-ink">{t.pro.revenue.planTitle(plan.name)}</span>
              <span className="block truncate text-[13.5px] text-muted">
                {formatPrice(plan.priceCents, locale)}
                {s.plan.perMonth} · {plan.description[locale]}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-ink">
              {s.plan.manage}
              <ArrowRight size={15} aria-hidden />
            </span>
          </Link>
        </Section>

        {/* ------------------------------------------------ the account */}
        <Section id="compte" title={s.account.title}>
          <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
            <Sub title={s.account.personal}>
              <div className="border-y border-line">
                <ContactRows fullName={account?.full_name ?? ""} email={account?.email ?? ""} phone={account?.phone ?? null} />
              </div>
            </Sub>
            <Sub title={s.account.notifications}>
              <div className="border-y border-line">
                <NotificationPrefs prefs={readNotificationPrefs(coach.notification_prefs)} />
              </div>
              <p className="mt-3 text-[12.5px] leading-relaxed text-muted">{s.account.prefsNote}</p>
            </Sub>
            <Sub title={s.account.security}>
              <ul className="divide-y divide-line border-y border-line">
                <li>
                  <PasswordRow />
                </li>
                <li>
                  <PlannedRow label={s.account.twoFactor} value={s.account.twoFactorText} title={s.account.twoFactor} text={s.account.twoFactorSheet} testId="account-2fa" />
                </li>
              </ul>
            </Sub>
            <Sub title={s.account.payouts}>
              <div className="border-y border-line">
                <PlannedRow label={s.account.payoutAccount} value={s.account.payoutNone} title={s.account.payoutAccount} text={s.account.payoutSheet} testId="account-payout" />
              </div>
            </Sub>
            <Sub title={s.account.language}>
              <div className="border-y border-line">
                <LanguageRow />
              </div>
            </Sub>
            <Sub title={s.account.data}>
              <ul className="divide-y divide-line border-y border-line">
                <li>
                  <ExportRow />
                </li>
                <li>
                  <DeleteAccountRow requestedOn={account?.deletion_requested_at ? formatDate(account.deletion_requested_at, locale) : null} />
                </li>
              </ul>
            </Sub>
          </div>
          <ul className="mt-10 divide-y divide-line border-y border-line">
            <li>
              <HelpRow />
            </li>
            <li>
              <LogoutRow />
            </li>
          </ul>
          <p className="mt-6 flex items-start gap-2.5 text-[12.5px] leading-relaxed text-muted">
            <Lock size={14} className="mt-0.5 shrink-0" aria-hidden />
            {t.pro.documents.text}
          </p>
        </Section>
      </div>
    </div>
  );
}

// ================================================================== Mes revenus / stats

async function RevenueView({ userId, todayKey, planName, planLine }: { userId: string; todayKey: string; planName: string; planLine: string }) {
  const [{ t, locale }, coach, bookings, daysOff] = await Promise.all([getI18n(), getOwnCoach(userId), listBookings("coach", userId), listDaysOff(userId)]);
  if (!coach) return null;
  const r = t.pro.revenue;
  const now = new Date();
  const sessions: StatSession[] = bookings.map((booking) => ({
    id: booking.id,
    startsAt: booking.starts_at,
    endsAt: booking.ends_at,
    durationMin: booking.duration_min,
    priceCents: booking.price_cents,
    status: booking.status,
    customerId: booking.customer.id,
    customerName: booking.customer.name,
    service: booking.service_name,
  }));
  const rules = coach.availability_rules.map((rule) => ({ weekday: rule.weekday, start_time: rule.start_time, end_time: rule.end_time }));
  const figures = monthFigures(
    sessions,
    todayKey,
    now,
    rules,
    daysOff.map((item) => ({ from: item.starts_on, to: item.ends_on })),
  );
  const window = explorerWindow(todayKey);
  const days: ExplorerDay[] = dailyFigures(sessions, window.from, window.to, now).map((day) => ({
    key: day.key,
    revenueCents: day.revenueCents,
    sessions: day.sessions.map((session) => ({ id: session.id, time: formatTime(session.startsAt, locale), customerName: session.customerName, service: session.service, priceCents: session.priceCents })),
  }));
  const months = monthlyFigures(sessions, todayKey, now);
  const transactions = recentTransactions(sessions, now, 8);
  const payout = demoPayout(
    sessions.filter((session) => isCarriedOut(session, now)).map((session) => ({ price_cents: session.priceCents, ends_at: session.endsAt })),
    todayKey,
    now,
  );
  const money = (cents: number) => formatPrice(Math.round(cents / 100) * 100, locale);
  const monthName = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(locale), { timeZone: "UTC", ...options }).format(new Date(`${key}T12:00:00Z`));
  const hasHistory = months.some((month) => month.revenueCents > 0);
  const current = months[months.length - 1];

  return (
    <div className="mt-10 space-y-14">
      {/* ------------------------------------------------ the month in four figures */}
      <section data-testid="revenue-month">
        <h2 className="display text-[26px] text-ink md:text-[32px]">{r.monthTitle}</h2>
        <dl className="stagger mt-6 grid grid-cols-2 gap-x-6 gap-y-9 border-y border-line py-7 lg:grid-cols-4 lg:gap-x-0 lg:divide-x lg:divide-line">
          <div className="lg:pr-6">
            <dt className="eyebrow text-muted">{r.sessions}</dt>
            <dd className="stat mt-3 text-[52px] text-ink md:text-[64px]" data-testid="kpi-sessions">
              <CountUp value={figures.month.sessions} locale={locale} />
            </dd>
            <dd className="mt-2 text-[13px] text-muted">{r.sessionsDelta(figures.sessionsDelta)}</dd>
            {figures.upcoming > 0 ? <dd className="text-[13px] text-faint">{r.sessionsUpcoming(figures.upcoming)}</dd> : null}
          </div>
          <div className="lg:px-6">
            <dt className="eyebrow text-muted">{r.revenue}</dt>
            <dd className="stat mt-3 whitespace-nowrap text-[52px] text-volt md:text-[64px]" data-testid="kpi-revenue">
              <CountUp value={Math.round(figures.month.revenueCents / 100)} locale={locale} />
              <span className="ml-1.5 text-[0.42em] text-ink2">€</span>
            </dd>
            <dd className="mt-2 text-[13px] text-muted">
              {figures.revenueChange != null ? `${r.revenueChange(figures.revenueChange)} · ` : ""}
              {r.revenueNet(money(estimateNetCents(figures.month.revenueCents)))}
            </dd>
          </div>
          <div className="lg:px-6">
            <dt className="eyebrow text-muted">{r.fill}</dt>
            <dd className="stat mt-3 whitespace-nowrap text-[52px] text-ink md:text-[64px]" data-testid="kpi-fill">
              {figures.fillRate == null ? (
                "—"
              ) : (
                <>
                  <CountUp value={figures.fillRate} locale={locale} />
                  <span className="ml-1 text-[0.42em] text-ink2">%</span>
                </>
              )}
            </dd>
            {figures.fillRate == null ? (
              <dd className="mt-2 text-[13px] text-muted">
                <Link href="/pro/agenda?vue=disponibilites" className="underline underline-offset-4">
                  {r.fillNone}
                </Link>
              </dd>
            ) : (
              <>
                <dd className="mt-3 max-w-[150px]">
                  <Meter value={figures.fillRate} label={r.fill} className="!h-1.5" />
                </dd>
                <dd className="mt-2 text-[13px] text-muted">{r.fillNote}</dd>
              </>
            )}
          </div>
          <div className="lg:pl-6">
            <dt className="eyebrow text-muted">{r.reviews}</dt>
            <dd className="mt-3 flex h-[52px] items-center md:h-[64px]" data-testid="kpi-reviews">
              <span className="inline-flex h-9 items-center rounded-full border border-dashed border-line2 px-3.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink2">{r.soon}</span>
            </dd>
            <dd className="mt-2 text-[13px] text-muted">{r.reviewsNote}</dd>
          </div>
        </dl>
        <p className="mt-4 flex items-start gap-2.5 text-[12.5px] leading-relaxed text-muted">
          <Lock size={14} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            {r.privacy} {r.source}
          </span>
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ------------------------------------------------ next payout: a demonstration */}
        <section className="rounded-[28px] bg-white p-6 text-black md:p-7" data-testid="payout-demo">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-black/60">{r.payoutTitle}</h2>
            <span className="inline-flex h-5 items-center rounded-md border border-dashed border-black/40 px-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-black/70">{t.common.demo}</span>
          </div>
          <p className="stat mt-4 whitespace-nowrap text-[60px] md:text-[72px]">
            <CountUp value={Math.round(payout.amountCents / 100)} locale={locale} />
            <span className="ml-1.5 text-[0.42em] text-black/55">€</span>
          </p>
          <p className="mt-2 text-[14px] leading-relaxed text-black/70">{payout.sessions > 0 ? r.payoutLine(payout.sessions, formatDateKey(payout.dateKey, locale)) : r.payoutNone}</p>
          <p className="mt-3 text-[14px] font-semibold">{r.noCommission}</p>
          <p className="mt-4 border-t border-black/15 pt-3 text-[12.5px] leading-relaxed text-black/60">{r.payoutDemo}</p>
        </section>

        {/* ------------------------------------------------ reviews: not yet, and nothing invented */}
        <section className="rounded-[28px] border border-line p-6 md:p-7" data-testid="reviews-soon">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sand2 text-ink2">
            <Sparkles size={20} aria-hidden />
          </span>
          <h2 className="display mt-5 text-[24px] text-ink">{r.reviewsTitle}</h2>
          <p className="mt-3 text-[14.5px] leading-relaxed text-muted">{r.reviewsText}</p>
        </section>
      </div>

      {/* ------------------------------------------------ explorer */}
      <RevenueExplorer days={days} today={todayKey} />

      {/* ------------------------------------------------ six months */}
      <section data-testid="revenue-six-months">
        <h2 className="display text-[24px] text-ink md:text-[28px]">{r.sixMonths}</h2>
        {hasHistory && current ? (
          <>
            <p className="stat mt-6 whitespace-nowrap text-[44px] text-ink md:text-[56px]">
              <CountUp value={Math.round(current.revenueCents / 100)} locale={locale} />
              <span className="ml-1.5 text-[0.42em] text-muted">€</span>
            </p>
            <p className="mt-1.5 text-[13.5px] capitalize-first text-muted">{monthName(current.from, { month: "long", year: "numeric" })}</p>
            <MoneyBars
              className="mt-6"
              height={150}
              highlight={current.key}
              data={months.map((month) => ({ key: month.key, label: monthName(month.from, { month: "short" }).replace(".", ""), value: month.revenueCents }))}
            />
          </>
        ) : (
          <p className="mt-4 text-[14.5px] text-muted">{r.sixMonthsEmpty}</p>
        )}
      </section>

      {/* ------------------------------------------------ the plan */}
      <Link href="/pro/abonnement" className="press flex items-center gap-4 rounded-[24px] bg-sand p-5 hover:bg-sand2" data-testid="plan-box">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-volt-soft text-volt">
          <Star size={20} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold text-ink">{r.planTitle(planName)}</span>
          <span className="block truncate text-[13.5px] text-muted">{planLine}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-ink">
          {r.manage}
          <ArrowRight size={15} aria-hidden />
        </span>
      </Link>

      {/* ------------------------------------------------ transactions, from the sessions carried out */}
      <section data-testid="transactions">
        <h2 className="display text-[24px] text-ink md:text-[28px]">{r.transactions}</h2>
        {transactions.length === 0 ? (
          <p className="mt-4 text-[14.5px] text-muted">{r.transactionsNone}</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {transactions.map((session) => {
              const done = session.status === "completed";
              return (
                <li key={session.id} className="flex items-center gap-3.5 py-3.5" data-testid="transaction">
                  <Avatar name={session.customerName} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-ink">{session.customerName}</span>
                    <span className="block truncate text-[13px] text-muted">
                      {session.service} · {formatDateKey(parisDateKey(session.startsAt), locale, "short")}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="stat block text-[18px] text-ink">+{formatPrice(session.priceCents, locale)}</span>
                    <span className={done ? "mt-1 block text-[11.5px] font-semibold text-volt" : "mt-1 block text-[11.5px] font-semibold text-muted"}>{done ? r.done : r.toClose}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 max-w-2xl text-[12.5px] leading-relaxed text-muted">{r.transactionsNote}</p>
      </section>
    </div>
  );
}
