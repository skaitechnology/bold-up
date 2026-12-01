"use client";

import { clsx } from "clsx";
import { Camera, Music2, Play, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveNotificationPrefsAction, savePackageAction, savePolicyAction, saveSocialsAction, setSocialsHiddenAction } from "@/lib/actions/pro";
import { CANCEL_FEE_PCTS, CANCEL_FREE_HOURS, type CoachFieldKey } from "@/lib/domain";
import type { ActionResult } from "@/lib/errors";
import { useI18n } from "@/lib/i18n/client";
import { EyeToggle, FieldGroup, FieldTag, ProSwitch } from "./controls";
import { PhotoUploader } from "./photo-uploader";
import { BIO_MIN, parseEuros } from "./profile-draft";
import { NOTIFICATION_PREF_KEYS, SOCIAL_KEYS, socialUrl, type NotificationPref, type SocialKey } from "./settings";

/** A settings line: small label, value, and what sits on the right (chevron, badge, switch). */
export function SettingLine({ label, value, right, tone }: { label: string; value: ReactNode; right?: ReactNode; tone?: "danger" }) {
  return (
    <span className="flex w-full items-center gap-3 py-3.5 text-left">
      <span className="min-w-0 flex-1">
        <span className={clsx("block text-[11px] font-semibold uppercase tracking-[0.1em]", tone === "danger" ? "text-danger" : "text-faint")}>{label}</span>
        <span className={clsx("mt-0.5 block text-[15px] font-semibold leading-snug", tone === "danger" ? "text-danger" : "text-ink")}>{value}</span>
      </span>
      {right}
    </span>
  );
}

/**
 * A switch bound to a server action that takes the new state. The change shows at once and
 * is confirmed by a message; if the server refuses it, the switch comes back.
 */
export function ToggleSetting({
  label,
  checked,
  action,
  on,
  off,
  toastOn,
  toastOff,
  locked,
  testId,
}: {
  label: string;
  checked: boolean;
  action: (checked: boolean) => Promise<ActionResult>;
  /** Value line shown when on / off. */
  on: string;
  off: string;
  toastOn: string;
  toastOff: string;
  /** When set, the switch is disabled and this explains why. */
  locked?: string;
  testId?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const value = optimistic ?? checked;
  const change = (next: boolean) => {
    setOptimistic(next);
    startTransition(async () => {
      const result = await action(next);
      if (!result.ok) toast.error(t.common.errors[result.error]);
      else toast.success(next ? toastOn : toastOff);
      router.refresh();
      setOptimistic(null);
    });
  };
  return (
    <div data-testid={testId} data-checked={value ? "true" : "false"}>
      <SettingLine label={label} value={locked ?? (value ? on : off)} right={<ProSwitch checked={value} onChange={change} disabled={pending || Boolean(locked)} label={label} testId={testId ? `${testId}-switch` : undefined} />} />
    </div>
  );
}

const IDENTITY_KEYS = ["photo", "birth_date", "bio"] as const satisfies readonly CoachFieldKey[];

/**
 * The fields of « Informations publiques », inside the identity form: name, tagline, date
 * of birth and description, with the eye and × controls. The flags travel with the form.
 */
export function IdentityFields({
  userId,
  photoPath,
  displayName,
  headline,
  birthDate,
  bio,
  hidden: initialHidden,
  skipped: initialSkipped,
}: {
  userId: string;
  photoPath: string | null;
  displayName: string;
  headline: string;
  birthDate: string;
  bio: string;
  hidden: CoachFieldKey[];
  skipped: CoachFieldKey[];
}) {
  const { t } = useI18n();
  const p = t.pro.profile;
  const s = t.pro.settings.identity;
  const [hidden, setHidden] = useState(() => initialHidden.filter((key) => (IDENTITY_KEYS as readonly string[]).includes(key)));
  const [skipped, setSkipped] = useState(() => initialSkipped.filter((key) => (IDENTITY_KEYS as readonly string[]).includes(key)));
  const [text, setText] = useState(bio);
  const toggle = (list: CoachFieldKey[], key: CoachFieldKey) => (list.includes(key) ? list.filter((item) => item !== key) : [...list, key]);
  const left = Math.max(0, BIO_MIN - text.trim().length);

  return (
    <div className="space-y-7">
      <input type="hidden" name="flags" value="1" />
      {hidden.map((key) => (
        <input key={key} type="hidden" name="hidden" value={key} />
      ))}
      {skipped.map((key) => (
        <input key={key} type="hidden" name="skipped" value={key} />
      ))}

      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <PhotoUploader userId={userId} photoPath={photoPath} name={displayName} />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {hidden.includes("photo") ? <FieldTag>{t.pro.fields.hiddenTag}</FieldTag> : null}
          <EyeToggle hidden={hidden.includes("photo")} onToggle={() => setHidden((current) => toggle(current, "photo"))} testId="eye-photo" />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Field label={p.displayName}>
          <Input name="display_name" required minLength={2} maxLength={80} defaultValue={displayName} autoComplete="name" />
        </Field>
        <Field label={p.headline} hint={p.headlineHint}>
          <Input name="headline" maxLength={120} defaultValue={headline} placeholder={p.headlinePlaceholder} />
        </Field>
      </div>

      <FieldGroup
        label={s.birthDate}
        hidden={hidden.includes("birth_date")}
        onHide={() => setHidden((current) => toggle(current, "birth_date"))}
        skipped={skipped.includes("birth_date")}
        onSkip={() => setSkipped((current) => toggle(current, "birth_date"))}
      >
        <Input name="birth_date" type="date" defaultValue={birthDate} min="1920-01-01" aria-label={s.birthDate} className="max-w-[220px]" autoComplete="bday" />
      </FieldGroup>
      {/* a disabled field is not submitted: keep the stored date when it is marked « non renseigné » */}
      {skipped.includes("birth_date") ? <input type="hidden" name="birth_date" value={birthDate} /> : null}

      <FieldGroup label={s.bio} hidden={hidden.includes("bio")} onHide={() => setHidden((current) => toggle(current, "bio"))}>
        <Textarea name="bio" rows={6} maxLength={1200} value={text} onChange={(event) => setText(event.target.value)} placeholder={s.bioPlaceholder} aria-label={s.bio} />
        <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-[12.5px] text-muted">
          <span>{left > 0 ? s.bioShort(left) : ""}</span>
          <span className="tabular">{hidden.includes("bio") ? s.bioCountHidden(text.length) : s.bioCount(text.length)}</span>
        </p>
      </FieldGroup>
    </div>
  );
}

/** « Abonnement mensuel »: the optional monthly package (price and number of sessions). */
export function PackageForm({ priceCents, sessions }: { priceCents: number | null; sessions: number | null }) {
  const { t } = useI18n();
  const s = t.pro.settings.prices;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [price, setPrice] = useState(priceCents == null ? "" : String(priceCents / 100));
  const [count, setCount] = useState(sessions == null ? "" : String(sessions));

  const save = (remove = false) =>
    startTransition(async () => {
      const amount = remove ? null : parseEuros(price);
      const included = remove || !/^\d{1,2}$/.test(count) ? null : Number(count);
      if (!remove && amount == null) {
        toast.error(t.common.errors.invalid_input);
        return;
      }
      const result = await savePackageAction({ monthlyPrice: amount, monthlySessions: included && included >= 1 ? included : null });
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        return;
      }
      if (remove) {
        setPrice("");
        setCount("");
      }
      toast.success(remove ? s.packageRemoved : s.packageSaved);
      router.refresh();
    });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      className="grid max-w-xl gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      data-testid="package-form"
    >
      <Field label={s.packagePrice}>
        <Input inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value.replace(/[^\d.,]/g, "").slice(0, 8))} placeholder="149" data-testid="package-price" />
      </Field>
      <Field label={s.packageSessions}>
        <Input inputMode="numeric" value={count} onChange={(event) => setCount(event.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="8" data-testid="package-sessions" />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" variant="secondary" loading={pending} className="!h-12" data-testid="package-save">
          {s.packageSave}
        </Button>
      </div>
      {priceCents != null ? (
        <button type="button" onClick={() => save(true)} disabled={pending} className="justify-self-start text-[13px] font-semibold text-muted underline-offset-4 hover:text-danger hover:underline sm:col-span-3">
          {s.packageRemove}
        </button>
      ) : null}
    </form>
  );
}

/** « Annulation et absences »: two choices, saved as soon as one is tapped, with the sentence athletes read. */
export function PolicyForm({ freeHours: initialHours, feePct: initialPct }: { freeHours: number; feePct: number }) {
  const { t } = useI18n();
  const s = t.pro.settings.policy;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [policy, setPolicy] = useState({ freeHours: initialHours, feePct: initialPct });

  const change = (patch: Partial<typeof policy>) => {
    const next = { ...policy, ...patch };
    const previous = policy;
    setPolicy(next);
    startTransition(async () => {
      const result = await savePolicyAction(next);
      if (!result.ok) {
        setPolicy(previous);
        toast.error(t.common.errors[result.error]);
        return;
      }
      toast.success(s.saved);
      router.refresh();
    });
  };

  return (
    <div data-testid="policy-form" data-hours={policy.freeHours} data-pct={policy.feePct} className={pending ? "opacity-80" : undefined}>
      <p className="text-[14px] font-semibold text-ink">{s.free}</p>
      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={s.free}>
        {CANCEL_FREE_HOURS.map((hours) => (
          <Chip key={hours} active={policy.freeHours === hours} onClick={() => policy.freeHours !== hours && change({ freeHours: hours })} role="radio" aria-checked={policy.freeHours === hours} data-testid={`policy-hours-${hours}`}>
            {s.hoursBefore(hours)}
          </Chip>
        ))}
      </div>
      <p className="mt-6 text-[14px] font-semibold text-ink">{s.fee}</p>
      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={s.fee}>
        {CANCEL_FEE_PCTS.map((pct) => (
          <Chip key={pct} active={policy.feePct === pct} onClick={() => policy.feePct !== pct && change({ feePct: pct })} role="radio" aria-checked={policy.feePct === pct} data-testid={`policy-pct-${pct}`}>
            {s.feeOption(pct)}
          </Chip>
        ))}
      </div>
      <p className="mt-6 rounded-[20px] border border-volt-line bg-volt-soft px-4 py-3.5 text-[14px] leading-relaxed text-ink2" aria-live="polite" data-testid="policy-summary">
        {s.summaryStart} <strong className="font-semibold text-ink">{s.summaryFree(policy.freeHours)}</strong> {s.summaryMiddle} <strong className="font-semibold text-ink">{s.summaryFee(policy.feePct)}</strong> {s.summaryEnd}
      </p>
    </div>
  );
}

/** « Réseaux sociaux »: three handles and a website. */
export function SocialsForm({ socials, website }: { socials: Record<SocialKey, string>; website: string }) {
  const { t } = useI18n();
  const s = t.pro.settings.socials;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState({ ...socials, website });
  const set = (key: keyof typeof value) => (event: React.ChangeEvent<HTMLInputElement>) => setValue((current) => ({ ...current, [key]: event.target.value }));

  const save = () =>
    startTransition(async () => {
      const result = await saveSocialsAction(value);
      if (!result.ok) {
        toast.error(result.error === "invalid_input" ? s.invalid : t.common.errors[result.error]);
        return;
      }
      toast.success(s.saved);
      router.refresh();
    });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      data-testid="socials-form"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={t.pro.profile.instagram} optional={t.common.optional}>
          <Input value={value.instagram} onChange={set("instagram")} maxLength={60} placeholder={s.handlePlaceholder} autoCapitalize="none" autoComplete="off" data-testid="social-instagram" />
        </Field>
        <Field label="TikTok" optional={t.common.optional}>
          <Input value={value.tiktok} onChange={set("tiktok")} maxLength={60} placeholder={s.handlePlaceholder} autoCapitalize="none" autoComplete="off" data-testid="social-tiktok" />
        </Field>
        <Field label={s.youtube} optional={t.common.optional}>
          <Input value={value.youtube} onChange={set("youtube")} maxLength={120} placeholder={s.youtubePlaceholder} autoCapitalize="none" autoComplete="off" data-testid="social-youtube" />
        </Field>
        <Field label={s.website} optional={t.common.optional}>
          <Input value={value.website} onChange={set("website")} type="url" maxLength={200} placeholder="https://" autoCapitalize="none" autoComplete="url" data-testid="social-website" />
        </Field>
      </div>
      <Button type="submit" variant="secondary" loading={pending} className="mt-5" data-testid="socials-save">
        {s.save}
      </Button>
    </form>
  );
}

/** The four notification preferences. Saved together each time one changes. */
export function NotificationPrefs({ prefs: initial }: { prefs: Record<NotificationPref, boolean> }) {
  const { t } = useI18n();
  const a = t.pro.settings.account;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [prefs, setPrefs] = useState(initial);

  const change = (key: NotificationPref, next: boolean) => {
    const previous = prefs;
    const updated = { ...prefs, [key]: next };
    setPrefs(updated);
    startTransition(async () => {
      const result = await saveNotificationPrefsAction(updated);
      if (!result.ok) {
        setPrefs(previous);
        toast.error(t.common.errors[result.error]);
        return;
      }
      toast.success(next ? a.prefOn(a.prefs[key].label) : a.prefOff(a.prefs[key].label));
      router.refresh();
    });
  };

  return (
    <ul className="divide-y divide-line" data-testid="notification-prefs">
      {NOTIFICATION_PREF_KEYS.map((key) => (
        <li key={key} data-pref={key} data-checked={prefs[key] ? "true" : "false"}>
          <SettingLine label={a.prefs[key].label} value={a.prefs[key].text} right={<ProSwitch checked={prefs[key]} onChange={(next) => change(key, next)} disabled={pending} label={a.prefs[key].label} testId={`pref-${key}`} />} />
        </li>
      ))}
    </ul>
  );
}

const SOCIAL_ICONS: Record<SocialKey, LucideIcon> = { instagram: Camera, tiktok: Music2, youtube: Play };
const SOCIAL_NAMES: Record<SocialKey, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" };

/** The coach's networks under their name, and the switch that shows or hides them on the public profile. */
export function SocialsBar({ socials, hidden }: { socials: Record<SocialKey, string>; hidden: boolean }) {
  const { t } = useI18n();
  const s = t.pro.settings;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const isHidden = optimistic ?? hidden;
  const filled = SOCIAL_KEYS.filter((key) => socials[key]);

  const change = (shown: boolean) => {
    setOptimistic(!shown);
    startTransition(async () => {
      const result = await setSocialsHiddenAction(!shown);
      if (!result.ok) toast.error(t.common.errors[result.error]);
      else toast.success(shown ? s.socialsOn : s.socialsOff);
      router.refresh();
      setOptimistic(null);
    });
  };

  if (filled.length === 0) {
    return (
      <a href="#reseaux" className="inline-flex h-10 items-center rounded-full border border-dashed border-line2 px-4 text-[13px] font-semibold text-ink2 hover:border-ink hover:text-ink">
        {s.socialsAdd}
      </a>
    );
  }
  return (
    <div className="flex items-center gap-2" data-testid="socials-bar" data-hidden={isHidden ? "true" : "false"}>
      {filled.map((key) => {
        const Icon = SOCIAL_ICONS[key];
        return (
          <a
            key={key}
            href={socialUrl(key, socials[key])}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${SOCIAL_NAMES[key]} : ${socials[key]}`}
            title={`${SOCIAL_NAMES[key]} · ${socials[key]}`}
            className={clsx("press inline-flex h-10 w-10 items-center justify-center rounded-full border border-line2 text-ink transition-opacity hover:border-ink", isHidden && "opacity-30")}
          >
            <Icon size={17} aria-hidden />
          </a>
        );
      })}
      <ProSwitch checked={!isHidden} onChange={change} disabled={pending} label={s.socialsLabel} testId="socials-switch" />
    </div>
  );
}
