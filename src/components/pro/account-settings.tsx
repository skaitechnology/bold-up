"use client";

import Link from "next/link";
import { ChevronRight, Download, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition, type ReactNode } from "react";
import { LanguageSwitch } from "@/components/site/language-switch";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { requestDeletionAction } from "@/lib/actions/account";
import { signOutAction, updatePasswordAction, type AuthFormState } from "@/lib/actions/auth";
import { saveContactAction } from "@/lib/actions/pro";
import { useI18n } from "@/lib/i18n/client";
import { SettingLine } from "./settings-controls";

const chevron = <ChevronRight size={17} aria-hidden className="shrink-0 text-faint" />;
const rowClass = "press block w-full rounded-xl text-left hover:bg-paper";

function PlannedTag() {
  const { t } = useI18n();
  return <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-line2 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink3">{t.pro.settings.account.planned}</span>;
}

/** A line that opens a sheet saying, honestly, what exists today and what is planned. */
export function PlannedRow({ label, value, title, text, action, testId }: { label: string; value: string; title: string; text: string; action?: ReactNode; testId?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={rowClass} data-testid={testId}>
        <SettingLine label={label} value={value} right={<span className="flex items-center gap-2"><PlannedTag />{chevron}</span>} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title} closeLabel={t.common.actions.close}>
        <div className="pt-1" data-testid={testId ? `${testId}-sheet` : undefined}>
          <PlannedTag />
          <p className="mt-3 text-[14.5px] leading-relaxed text-ink2">{text}</p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            {action}
            <Button variant="secondary" size="lg" block onClick={() => setOpen(false)}>
              {t.common.actions.close}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

/** Name, e-mail and phone. The name and the phone are edited in a sheet; the e-mail is the login. */
export function ContactRows({ fullName, email, phone }: { fullName: string; email: string; phone: string | null }) {
  const { t } = useI18n();
  const a = t.pro.settings.account;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(fullName);
  const [number, setNumber] = useState(phone ?? "");

  const save = () =>
    startTransition(async () => {
      const result = await saveContactAction({ fullName: name, phone: number });
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        return;
      }
      toast.success(a.contactSaved);
      setOpen(false);
      router.refresh();
    });

  return (
    <>
      <ul className="divide-y divide-line">
        <li>
          <button type="button" onClick={() => setOpen(true)} className={rowClass} data-testid="account-name">
            <SettingLine label={a.name} value={fullName || a.empty} right={chevron} />
          </button>
        </li>
        <li>
          <PlannedRow label={a.email} value={email} title={a.emailTitle} text={a.emailText} testId="account-email" />
        </li>
        <li>
          <button type="button" onClick={() => setOpen(true)} className={rowClass} data-testid="account-phone">
            <SettingLine label={a.phone} value={phone || a.empty} right={chevron} />
          </button>
        </li>
      </ul>
      <Sheet open={open} onClose={() => setOpen(false)} title={a.contactTitle} description={a.contactText} closeLabel={t.common.actions.close}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="space-y-4 pt-2"
          data-testid="contact-form"
        >
          <Field label={a.name}>
            <Input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} autoComplete="name" />
          </Field>
          <Field label={a.phone} optional={t.common.optional}>
            <Input value={number} onChange={(event) => setNumber(event.target.value)} type="tel" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="06 12 34 56 78" />
          </Field>
          <div className="flex gap-2 pt-2">
            <Button variant="secondary" block onClick={() => setOpen(false)}>
              {t.common.actions.cancel}
            </Button>
            <Button type="submit" block loading={pending} data-testid="contact-save">
              {t.common.actions.save}
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

/** « Mot de passe »: a real change, through the same action as the rest of the site. */
export function PasswordRow() {
  const { t } = useI18n();
  const a = t.pro.settings.account;
  const [open, setOpen] = useState(false);
  // The result is handled where the action resolves: a message, and the sheet closes on success.
  const [, formAction, pending] = useActionState<AuthFormState, FormData>(async (previous, formData) => {
    const result = await updatePasswordAction(previous, formData);
    if (result.notice === "password_updated") {
      toast.success(t.account.profile.passwordChanged);
      setOpen(false);
    } else if (result.error) {
      toast.error(t.common.errors[result.error]);
    }
    return result;
  }, {});

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={rowClass} data-testid="account-password">
        <SettingLine label={a.password} value={a.passwordText} right={chevron} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t.account.profile.changePassword} closeLabel={t.common.actions.close}>
        <form action={formAction} className="space-y-4 pt-2" data-testid="password-form">
          <Field label={t.account.profile.newPassword} hint={t.account.auth.passwordHint}>
            <Input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
          </Field>
          <div className="flex gap-2 pt-2">
            <Button variant="secondary" block onClick={() => setOpen(false)}>
              {t.common.actions.cancel}
            </Button>
            <Button type="submit" block loading={pending}>
              {t.common.actions.save}
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

export function LanguageRow() {
  const { t } = useI18n();
  const a = t.pro.settings.account;
  return <SettingLine label={a.languageApp} value={t.common.languageName} right={<LanguageSwitch />} />;
}

/** Downloads the coach's own data as a JSON file (built on the server from their own rows). */
export function ExportRow() {
  const { t } = useI18n();
  const a = t.pro.settings.account;
  return (
    <a href="/pro/export" download className={rowClass} data-testid="account-export">
      <SettingLine label={a.exportData} value={a.exportText} right={<Download size={17} aria-hidden className="shrink-0 text-ink2" />} />
    </a>
  );
}

/** « Supprimer mon compte »: a real request, after a confirmation. An administrator completes it. */
export function DeleteAccountRow({ requestedOn }: { requestedOn: string | null }) {
  const { t } = useI18n();
  const a = t.pro.settings.account;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  if (requestedOn) return <SettingLine label={a.deleteAccount} value={a.deleteRequested(requestedOn)} tone="danger" />;

  const confirm = () =>
    startTransition(async () => {
      const result = await requestDeletionAction();
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        return;
      }
      toast.success(a.deleteDone);
      setOpen(false);
      router.refresh();
    });

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={rowClass} data-testid="account-delete">
        <SettingLine label={a.deleteAccount} value={a.deleteText} tone="danger" right={chevron} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={a.deleteTitle} closeLabel={t.common.actions.close}>
        <div className="pt-1" data-testid="account-delete-sheet">
          <p className="text-[14.5px] leading-relaxed text-ink2">{a.deleteSheet}</p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" size="lg" block onClick={() => setOpen(false)}>
              {t.common.actions.cancel}
            </Button>
            <Button variant="danger" size="lg" block loading={pending} onClick={confirm} data-testid="account-delete-confirm">
              {a.deleteConfirm}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

export function HelpRow() {
  const { t } = useI18n();
  const a = t.pro.settings.account;
  return (
    <PlannedRow
      label={a.help}
      value={a.helpText}
      title={a.help}
      text={a.helpSheet}
      testId="account-help"
      action={
        <Link href="/pro/documents" className="press inline-flex h-[52px] w-full items-center justify-center rounded-full bg-volt px-7 text-[15.5px] font-semibold text-black hover:brightness-110">
          {a.helpDocuments}
        </Link>
      }
    />
  );
}

export function LogoutRow() {
  const { t } = useI18n();
  return (
    <form action={signOutAction}>
      <button type="submit" className={rowClass} data-testid="logout-row">
        <span className="flex items-center gap-3 py-4 text-[15px] font-semibold text-danger">
          <LogOut size={18} aria-hidden />
          {t.pro.settings.account.logout}
        </span>
      </button>
    </form>
  );
}
