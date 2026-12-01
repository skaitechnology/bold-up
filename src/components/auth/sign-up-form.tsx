"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { ArrowRight, Dumbbell, Search } from "lucide-react";
import { useActionState, useState } from "react";
import { ProMark } from "@/components/site/site-pro-mark";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Notice } from "@/components/ui/misc";
import { SegmentedControl } from "@/components/ui/segmented";
import { signUpAction, type AuthFormState } from "@/lib/actions/auth";
import { useI18n } from "@/lib/i18n/client";
import { AuthSide } from "./auth-side";
import { GoogleButton } from "./google-button";

type Role = "customer" | "coach";

/**
 * Sign-up in three actions: say who you are (athlete or coach), fill three fields, submit.
 * Everything else about a coach profile is completed later, in BoldUP Pro.
 */
export function SignUpForm({ initialRole, next, googleEnabled }: { initialRole: Role | null; next: string | null; googleEnabled: boolean }) {
  const { t } = useI18n();
  const a = t.account.auth;
  const s = t.common.authSide;
  const roles = t.common.roles;
  const [role, setRole] = useState<Role | null>(initialRole);
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(signUpAction, {});

  const side =
    role === "coach" ? (
      <AuthSide eyebrow={s.coachEyebrow} title={a.sideTitleCoach} text={a.sideTextCoach} points={[s.coach1, s.coach2, s.coach3]} />
    ) : (
      <AuthSide eyebrow={s.athleteEyebrow} title={a.sideTitleCustomer} text={a.sideTextCustomer} points={[s.athlete1, s.athlete2, s.athlete3]} />
    );
  const loginLink = (
    <p className="mt-8 border-t border-line pt-6 text-[14px] text-muted">
      {a.haveAccount}{" "}
      <Link href={next ? `/connexion?next=${encodeURIComponent(next)}` : "/connexion"} className="font-semibold text-ink underline decoration-volt underline-offset-[5px]">
        {t.common.nav.login}
      </Link>
    </p>
  );

  if (!role) {
    const options = [
      { role: "customer" as const, label: roles.athlete, title: a.roleCustomer, text: a.roleCustomerText, icon: Search },
      { role: "coach" as const, label: roles.coach, title: a.roleCoach, text: a.roleCoachText, icon: Dumbbell },
    ];
    return (
      <div className="animate-fade-up">
        {side}
        <h1 className="display text-[40px] text-ink md:text-[52px]">{a.signupTitle}</h1>
        <p className="mt-4 text-[15.5px] leading-relaxed text-muted">{a.signupText}</p>
        <p className="eyebrow mt-10 text-faint">{a.roleQuestion}</p>
        <div className="stagger mt-4 space-y-3">
          {options.map((option) => (
            <button
              key={option.role}
              type="button"
              onClick={() => setRole(option.role)}
              data-testid={`role-${option.role}`}
              className="press group flex w-full items-center gap-4 rounded-[24px] border border-line2 bg-paper p-5 text-left transition-colors hover:border-volt hover:bg-sand focus-visible:!rounded-[24px]"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink transition-colors group-hover:bg-volt group-hover:text-black">
                <option.icon size={20} strokeWidth={2} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2.5">
                  <span className="eyebrow text-volt">{option.label}</span>
                  {option.role === "coach" ? <ProMark className="text-[12px]" /> : null}
                </span>
                <span className="mt-1.5 block font-display text-[19px] font-extrabold tracking-[-0.02em] text-ink">{option.title}</span>
                <span className="mt-1 block text-[13.5px] leading-snug text-muted">{option.text}</span>
              </span>
              <ArrowRight size={18} aria-hidden className="shrink-0 text-faint transition-[color,translate] duration-200 group-hover:translate-x-1 group-hover:text-volt" />
            </button>
          ))}
        </div>
        {loginLink}
      </div>
    );
  }

  const coach = role === "coach";
  return (
    <div className="animate-fade-up">
      {side}
      <SegmentedControl
        label={a.roleQuestion}
        value={role}
        onChange={setRole}
        size="sm"
        tone="white"
        options={[
          { value: "customer", label: roles.athlete, testId: "role-switch-customer" },
          { value: "coach", label: roles.coach, testId: "role-switch-coach" },
        ]}
        className="w-[220px]"
      />
      <h1 className="display mt-7 text-[38px] text-ink md:text-[48px]">{coach ? a.coachSignupTitle : a.customerSignupTitle}</h1>
      <p className="mt-4 text-[15.5px] leading-relaxed text-muted">{coach ? a.coachSignupText : a.customerSignupText}</p>

      {googleEnabled ? (
        <div className="mt-8">
          <GoogleButton label={a.google} role={role} next={next} />
          <div className="my-6 flex items-center gap-4 text-[12px] font-medium uppercase tracking-[0.14em] text-faint">
            <span className="h-px flex-1 bg-line" />
            {a.or}
            <span className="h-px flex-1 bg-line" />
          </div>
        </div>
      ) : null}

      <form action={formAction} className={clsx("space-y-4", !googleEnabled && "mt-8")} noValidate>
        <input type="hidden" name="role" value={role} />
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <Field label={a.fullName}>
          <Input name="fullName" autoComplete="name" required minLength={2} maxLength={80} defaultValue={state.values?.fullName} placeholder={a.fullNamePlaceholder} autoFocus />
        </Field>
        <Field label={a.email}>
          <Input name="email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" required defaultValue={state.values?.email} placeholder={a.emailPlaceholder} />
        </Field>
        <Field label={a.password} hint={a.passwordHint}>
          <Input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
        </Field>
        {state.error ? <Notice tone="danger">{t.common.errors[state.error]}</Notice> : null}
        <Button type="submit" size="lg" block loading={pending} iconRight={ArrowRight} className="!mt-6" data-testid="signup-submit">
          {coach ? a.createCoachAccount : a.createAccount}
        </Button>
      </form>

      <p className="mt-5 text-[12.5px] leading-relaxed text-faint">
        {a.consent}{" "}
        <Link href="/conditions" className="text-muted underline underline-offset-2 hover:text-ink">
          {a.consentTerms}
        </Link>{" "}
        {a.consentAnd}{" "}
        <Link href="/confidentialite" className="text-muted underline underline-offset-2 hover:text-ink">
          {a.consentPrivacy}
        </Link>
        .
      </p>
      {loginLink}
    </div>
  );
}
