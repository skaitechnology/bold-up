import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Camera, Check, CheckCheck, ChevronRight, Eye, FileCheck2, GraduationCap, Info, Lock, MessageCircle, ShieldCheck, Star, TrendingUp, UsersRound, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { SportIcon } from "@/components/brand/sport-icon";
import { CoachPortrait } from "@/components/coach/coach-portrait";
import { ShareButton } from "@/components/coach/share-button";
import { ContactRows, DeleteAccountRow, ExportRow, HelpRow, LanguageRow, LogoutRow, PasswordRow, PlannedRow } from "@/components/pro/account-settings";
import { DeleteButton } from "@/components/pro/delete-button";
import { DocumentUpload } from "@/components/pro/document-upload";
import { ParcoursForm } from "@/components/pro/parcours-form";
import { flagsFromRow, parcoursFromRow, whereFromRow } from "@/components/pro/profile-draft";
import { CountPill } from "@/components/pro/pro-nav";
import { ReminderSettings } from "@/components/pro/reminder-settings";
import { ServicesEditor } from "@/components/pro/services-editor";
import { readNotificationPrefs, readSocials } from "@/components/pro/settings";
import { IdentityFields, NotificationPrefs, PackageForm, PolicyForm, SettingLine, SocialsBar, SocialsForm, ToggleSetting } from "@/components/pro/settings-controls";
import { WhereForm } from "@/components/pro/where-form";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ChoiceChip, Field, Input, Select, Textarea } from "@/components/ui/field";
import { ThemeChoice } from "@/components/ui/theme-toggle";
import { isEmailConfigured } from "@/app/api/cron/reminders/email";
import { addQualificationAction, deleteQualificationAction, saveCoachingAction, saveIdentityAction, setPricesShownAction, setSapDeclaredAction, setVisibilityAction } from "@/lib/actions/pro";
import { requireActiveCoach } from "@/lib/auth/session";
import { listSports } from "@/lib/data/coaches";
import { getOwnAccount, getOwnCoach, getReminderSettings, listCoachDocuments, listDocumentTypes } from "@/lib/data/pro";
import { getShellData } from "@/lib/data/shell";
import { FORMATS, LEVELS, QUALIFICATION_KINDS, arePricesHidden, coachPlan, documentNeedsAction, hasApprovedSap, type QualificationKind } from "@/lib/domain";
import { siteUrl } from "@/lib/env";
import { addDaysToKey, formatDate, formatPrice, parisDateKey } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { DEFAULT_REMINDER_OFFSETS, cleanOffsets } from "@/lib/reminders";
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

const DOCUMENT_ROWS = ["identity", "diploma", "carte_pro", "insurance", "registration"];

export default async function ProProfilePage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const user = await requireActiveCoach("/pro/profil");
  if ((await searchParams).vue === "revenus") redirect("/pro/revenus"); // links from before the revenue had its own page
  const [{ t }, coach, documents, shell] = await Promise.all([getI18n(), getOwnCoach(user.id), listCoachDocuments(user.id), getShellData()]);
  if (!coach) return null;
  const s = t.pro.settings;
  const approved = coach.verification_status === "approved";
  const sapApproved = hasApprovedSap(documents);
  const sapDocument = documents.find((document) => document.type_code === "sap") ?? null;
  const socials = readSocials(coach.socials, coach.instagram);
  const publicUrl = `${siteUrl()}/coach/${coach.slug}`;
  const d = t.pro.dashboard;
  const status = coach.verification_status;
  const statusCopy = approved ? (coach.is_published ? d.status.approved : d.status.hidden) : status === "draft" ? d.status.ready : d.status[status];
  const systemNote = coach.review_note && coach.review_note in d.systemNotes ? d.systemNotes[coach.review_note as keyof typeof d.systemNotes] : coach.review_note;
  const menu: { href: string; label: string; icon: LucideIcon; count?: number }[] = [
    { href: "/pro/messages", label: s.menuItems.messages, icon: MessageCircle, count: shell.unreadMessages },
    { href: "/pro/clients", label: s.menuItems.clients, icon: UsersRound },
    { href: "/pro/revenus", label: s.menuItems.revenue, icon: TrendingUp },
    { href: "/pro/documents", label: s.menuItems.documents, icon: FileCheck2, count: documents.filter((document) => documentNeedsAction(document.status)).length },
    { href: "/pro/abonnement", label: s.menuItems.subscription, icon: Star },
  ];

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
            <a href="/pro/profil#identite" aria-label={s.changePhoto} title={s.changePhoto} className="press absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-sand2 text-ink ring-2 ring-base hover:bg-line2">
              <Camera size={14} aria-hidden />
            </a>
            {approved ? (
              <span className="absolute -bottom-1.5 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-volt text-black ring-2 ring-base" role="img" aria-label={sapApproved ? s.doubleVerified : s.verified} title={sapApproved ? s.doubleVerified : s.verified}>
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
      </header>

      {/* ------------------------------------------------ the state of the profile and its public address */}
      <section className="mt-6 rounded-[24px] bg-sand p-5" data-testid="status-card" data-status={status}>
        <div className="flex items-start gap-3.5">
          <span className={coach.is_published && approved ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-volt text-black" : "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink2"}>
            <ShieldCheck size={19} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold leading-snug text-ink">{statusCopy.title}</h2>
            {typeof statusCopy.text === "string" ? (
              <p className="mt-0.5 text-[13.5px] leading-snug text-muted" data-testid="status-text">
                {statusCopy.text}
              </p>
            ) : null}
            {!approved && systemNote ? (
              <p className="mt-2 text-[13.5px] leading-snug text-ink2" data-testid="review-note">
                {systemNote}
              </p>
            ) : null}
          </div>
        </div>
        {approved ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line2 pt-4">
            <p className="min-w-0 truncate text-[13px] tabular text-ink2" data-testid="public-url">
              {publicUrl.replace(/^https?:\/\//, "")}
            </p>
            <ShareButton url={publicUrl} title={coach.display_name} variant="full" />
          </div>
        ) : (
          <ButtonLink href="/pro/documents" size="sm" className="mt-4" iconRight={ArrowRight}>
            {s.documents.manage}
          </ButtonLink>
        )}
      </section>

      {/* phones: what the side navigation lists on a computer */}
      <nav aria-label={s.menu} className="mt-6 lg:hidden">
        <ul className="divide-y divide-line border-y border-line">
          {menu.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="press flex min-h-[56px] items-center gap-3.5" data-testid={`menu-${item.href.split("/").pop()}`}>
                <item.icon size={19} strokeWidth={1.8} aria-hidden className="shrink-0 text-ink2" />
                <span className="min-w-0 flex-1 text-[15.5px] font-medium text-ink">{item.label}</span>
                <CountPill value={item.count ?? 0} />
                <ChevronRight size={17} aria-hidden className="shrink-0 text-faint" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <SettingsView userId={user.id} />
    </div>
  );
}

// ================================================================== Paramètres

async function SettingsView({ userId }: { userId: string }) {
  const [{ t, locale }, coach, sports, documents, types, account, reminders] = await Promise.all([
    getI18n(),
    getOwnCoach(userId),
    listSports(),
    listCoachDocuments(userId),
    listDocumentTypes(),
    getOwnAccount(userId),
    getReminderSettings(userId),
  ]);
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
    { id: "rappels", label: s.nav.reminders },
    { id: "compte", label: s.nav.account },
  ];

  return (
    <div className="mt-2">
      <nav aria-label={s.jump} className="no-scrollbar sticky top-[60px] z-20 -mx-5 flex gap-2 overflow-x-auto border-b border-line bg-base/90 px-5 py-3 backdrop-blur-xl md:-mx-10 md:px-10 lg:top-0 lg:-mx-12 lg:px-12">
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

        {/* ------------------------------------------------ cancellation policy */}
        <Section id="annulation" title={s.policy.title} text={s.policy.text}>
          <PolicyForm freeHours={coach.cancel_free_hours} feePct={coach.cancel_fee_pct} />
          <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-muted">{s.policy.imprintNote}</p>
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

        {/* ------------------------------------------------ session reminders */}
        <Section id="rappels" title={t.pro.reminders.settings.title} text={t.pro.reminders.settings.text}>
          <ReminderSettings
            enabled={reminders.settings?.enabled ?? false}
            offsets={cleanOffsets(reminders.settings?.offsets_min ?? DEFAULT_REMINDER_OFFSETS)}
            channels={reminders.settings?.channels ?? ["app"]}
            planned={reminders.planned}
            emailAvailable={isEmailConfigured()}
          />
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
              <div className="divide-y divide-line border-y border-line">
                <LanguageRow />
                <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">{s.account.themeApp}</span>
                  <ThemeChoice />
                </div>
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
