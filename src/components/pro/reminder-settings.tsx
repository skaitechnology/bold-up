"use client";

import { clsx } from "clsx";
import { Bell, Check, Mail, MessageSquare, Plus, Smartphone, X, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input, Select } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveReminderSettingsAction } from "@/lib/actions/reminders";
import { useI18n } from "@/lib/i18n/client";
import { OFFSET_UNITS, REMINDER_MAX_OFFSETS, REMINDER_OFFSETS, cleanOffsets, offsetLabel, parseOffset, type OffsetUnit, type ReminderChannel } from "@/lib/reminders";
import { ProSwitch } from "./controls";
import { SettingLine } from "./settings-controls";

type Value = { enabled: boolean; offsets: number[]; channels: ReminderChannel[] };

function ChannelRow({ icon: Icon, label, text, muted, right, testId }: { icon: LucideIcon; label: string; text: string; muted?: boolean; right?: ReactNode; testId: string }) {
  return (
    <li className={clsx("flex min-h-[60px] items-center gap-3.5 py-3", muted && "text-faint")} data-testid={testId}>
      <Icon size={19} strokeWidth={1.8} aria-hidden className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className={clsx("block text-[15px] font-semibold", muted ? "text-muted" : "text-ink")}>{label}</span>
        <span className="block text-[13px] leading-snug text-muted">{text}</span>
      </span>
      {right}
    </li>
  );
}

/** « Rappels automatiques »: on or off, when, how. Each change is saved at once and replans the sessions to come. */
export function ReminderSettings({ enabled, offsets, channels, planned, emailAvailable }: { enabled: boolean; offsets: number[]; channels: string[]; planned: number; emailAvailable: boolean }) {
  const { t, locale } = useI18n();
  const r = t.pro.reminders;
  const s = r.settings;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState<Value>({
    enabled,
    offsets,
    // e-mail chosen earlier, provider gone since: it is off, and the next save records it
    channels: (["app", "email"] as const).filter((channel) => channel === "app" || (emailAvailable && channels.includes("email"))),
  });
  const [custom, setCustom] = useState("");
  const [unit, setUnit] = useState<OffsetUnit>("min");
  const [invalid, setInvalid] = useState(false);

  const save = (patch: Partial<Value>, message: string = s.saved) => {
    const previous = value;
    const next = { ...value, ...patch };
    setValue(next);
    startTransition(async () => {
      const result = await saveReminderSettingsAction(next);
      if (!result.ok) {
        setValue(previous);
        toast.error(t.common.errors[result.error]);
        return;
      }
      toast.success(message);
      router.refresh();
    });
  };
  const toggleOffset = (minutes: number) => {
    const has = value.offsets.includes(minutes);
    if (!has && value.offsets.length >= REMINDER_MAX_OFFSETS) return toast.info(s.full(REMINDER_MAX_OFFSETS));
    save({ offsets: cleanOffsets(has ? value.offsets.filter((item) => item !== minutes) : [...value.offsets, minutes]) });
  };
  const addCustom = () => {
    const minutes = parseOffset(custom, unit);
    if (minutes == null) {
      setInvalid(true);
      return;
    }
    if (!value.offsets.includes(minutes)) {
      if (value.offsets.length >= REMINDER_MAX_OFFSETS) return toast.info(s.full(REMINDER_MAX_OFFSETS));
      save({ offsets: cleanOffsets([...value.offsets, minutes]) });
    }
    setCustom("");
  };
  const extra = value.offsets.filter((minutes) => !(REMINDER_OFFSETS as readonly number[]).includes(minutes));

  return (
    <div className="max-w-2xl" data-testid="reminder-settings" data-enabled={value.enabled ? "true" : "false"}>
      <div className="border-y border-line">
        <SettingLine
          label={s.auto}
          value={value.enabled ? s.on : s.off}
          right={<ProSwitch checked={value.enabled} onChange={(next) => save({ enabled: next }, next ? s.onToast : s.offToast)} disabled={pending} label={s.auto} testId="reminder-toggle" />}
        />
      </div>

      {value.enabled ? (
        <div className="animate-fade-up">
          <p className="mt-3 text-[13px] text-muted" data-testid="reminder-planned">
            {value.offsets.length ? s.planned(planned) : s.none}
          </p>

          <h3 className="mt-8 text-[15px] font-semibold text-ink">{s.offsets}</h3>
          <p className="mt-0.5 text-[13px] text-muted">{s.offsetsHint(REMINDER_MAX_OFFSETS)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {REMINDER_OFFSETS.map((minutes) => {
              const active = value.offsets.includes(minutes);
              return (
                <Chip key={minutes} active={active} aria-pressed={active} disabled={pending} onClick={() => toggleOffset(minutes)} data-testid={`reminder-offset-${minutes}`}>
                  {active ? <Check size={14} strokeWidth={3} aria-hidden className="animate-pop" /> : null}
                  {offsetLabel(minutes, locale)}
                </Chip>
              );
            })}
            {extra.map((minutes) => (
              <Chip key={minutes} active aria-label={s.remove(offsetLabel(minutes, locale))} disabled={pending} onClick={() => toggleOffset(minutes)} data-testid={`reminder-offset-${minutes}`}>
                {offsetLabel(minutes, locale)}
                <X size={14} aria-hidden />
              </Chip>
            ))}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              addCustom();
            }}
            className="mt-4"
          >
            <p className="text-[13px] font-semibold text-ink2">{s.custom}</p>
            <div className="mt-2 flex max-w-md gap-2">
              <Input
                inputMode="numeric"
                value={custom}
                onChange={(event) => {
                  setCustom(event.target.value.replace(/\D/g, "").slice(0, 5));
                  setInvalid(false);
                }}
                aria-label={s.customValue}
                aria-invalid={invalid}
                placeholder="45"
                className="!w-24"
                data-testid="reminder-custom"
              />
              <Select value={unit} onChange={(event) => setUnit(event.target.value as OffsetUnit)} aria-label={s.customUnit}>
                {(Object.keys(OFFSET_UNITS) as OffsetUnit[]).map((key) => (
                  <option key={key} value={key}>
                    {s.units[key]}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="secondary" icon={Plus} disabled={!custom || pending} className="!h-12 shrink-0" data-testid="reminder-custom-add">
                {s.add}
              </Button>
            </div>
            <p className={clsx("mt-1.5 text-[12.5px]", invalid ? "text-danger" : "text-faint")}>{s.customInvalid}</p>
          </form>

          <h3 className="mt-8 text-[15px] font-semibold text-ink">{s.channels}</h3>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            <ChannelRow icon={Bell} label={r.channels.app} text={s.appLocked} testId="reminder-channel-app" right={<Check size={18} strokeWidth={2.6} className="mr-4 shrink-0 text-volt" aria-hidden />} />
            <ChannelRow
              icon={Mail}
              label={r.channels.email}
              text={emailAvailable ? s.emailText : s.emailOff}
              muted={!emailAvailable}
              testId="reminder-channel-email"
              right={
                emailAvailable ? (
                  <ProSwitch checked={value.channels.includes("email")} onChange={(next) => save({ channels: next ? ["app", "email"] : ["app"] })} disabled={pending} label={r.channels.email} testId="reminder-email-switch" />
                ) : null
              }
            />
            <ChannelRow icon={MessageSquare} label={r.channels.sms} text={s.later} muted testId="reminder-channel-sms" />
            <ChannelRow icon={Smartphone} label={r.channels.push} text={s.later} muted testId="reminder-channel-push" />
          </ul>
        </div>
      ) : null}
    </div>
  );
}
