"use client";

import { Check } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { Input, Textarea } from "@/components/ui/field";
import { BALL_SPORTS, COACH_LANGUAGES, COACH_SPECIALTIES, CONTACT_SPORTS, type CoachFieldKey, type VocabEntry } from "@/lib/domain";
import { useI18n } from "@/lib/i18n/client";
import { FieldGroup } from "./controls";
import type { FieldFlags, ParcoursValue } from "./profile-draft";

const PARCOURS_KEYS = ["palmares", "interventions", "specialties", "languages"] as const satisfies readonly CoachFieldKey[];
export { PARCOURS_KEYS };

function ChipSet({
  entries,
  selected,
  onToggle,
  testPrefix,
}: {
  entries: readonly VocabEntry[];
  selected: readonly string[];
  onToggle: (key: string) => void;
  testPrefix: string;
}) {
  const { locale } = useI18n();
  return (
    <>
      {entries.map((entry) => {
        const active = selected.includes(entry.key);
        return (
          <Chip key={entry.key} active={active} onClick={() => onToggle(entry.key)} data-testid={`${testPrefix}-${entry.key}`}>
            {active ? <Check size={14} strokeWidth={3} aria-hidden /> : null}
            {entry[locale]}
          </Chip>
        );
      })}
    </>
  );
}

/**
 * « Votre parcours »: palmarès, interventions, spécialités (with their sub-lists) and
 * languages. Everything here is optional (×) and can be hidden from the public profile (eye).
 * Controlled: the onboarding and the settings each keep the value and decide when to save.
 */
export function ParcoursEditor({
  value,
  onChange,
  flags,
  onFlags,
  showRequirement,
}: {
  value: ParcoursValue;
  onChange: (patch: Partial<ParcoursValue>) => void;
  flags: FieldFlags;
  onFlags: (next: FieldFlags) => void;
  /** Onboarding: says in words that these fields are optional. */
  showRequirement?: boolean;
}) {
  const { t } = useI18n();
  const p = t.pro.parcours;
  const toggleIn = (list: CoachFieldKey[], key: CoachFieldKey) => (list.includes(key) ? list.filter((item) => item !== key) : [...list, key]);
  const hide = (key: CoachFieldKey) => () => onFlags({ ...flags, hidden: toggleIn(flags.hidden, key) });
  const skip = (key: CoachFieldKey) => () => onFlags({ ...flags, skipped: toggleIn(flags.skipped, key) });
  const control = (key: CoachFieldKey) => ({
    hidden: flags.hidden.includes(key),
    onHide: hide(key),
    skipped: flags.skipped.includes(key),
    onSkip: skip(key),
    requirement: showRequirement ? (["optional"] as const) : undefined,
  });
  const toggleSpecialty = (key: string) =>
    onChange({ specialties: value.specialties.includes(key) ? value.specialties.filter((item) => item !== key) : [...value.specialties, key] });
  const toggleLanguage = (key: string) =>
    onChange({ languages: value.languages.includes(key) ? value.languages.filter((item) => item !== key) : [...value.languages, key] });

  return (
    <div className="space-y-8">
      <FieldGroup id="field-palmares" label={p.palmares} {...control("palmares")}>
        <Textarea
          rows={3}
          maxLength={1200}
          value={value.palmares}
          onChange={(event) => onChange({ palmares: event.target.value })}
          placeholder={p.palmaresPlaceholder}
          aria-label={p.palmares}
          data-testid="parcours-palmares"
        />
      </FieldGroup>

      <FieldGroup id="field-interventions" label={p.interventions} {...control("interventions")}>
        <Textarea
          rows={3}
          maxLength={1200}
          value={value.interventions}
          onChange={(event) => onChange({ interventions: event.target.value })}
          placeholder={p.interventionsPlaceholder}
          aria-label={p.interventions}
          data-testid="parcours-interventions"
        />
      </FieldGroup>

      <FieldGroup id="field-specialties" label={p.specialties} {...control("specialties")}>
        <div className="flex flex-wrap gap-2">
          <ChipSet entries={COACH_SPECIALTIES} selected={value.specialties} onToggle={toggleSpecialty} testPrefix="specialty" />
          <Chip active={value.otherSpecialtiesOn} onClick={() => onChange({ otherSpecialtiesOn: !value.otherSpecialtiesOn })} data-testid="specialty-other">
            {value.otherSpecialtiesOn ? <Check size={14} strokeWidth={3} aria-hidden /> : null}
            {p.other}
          </Chip>
        </div>
        {value.specialties.includes("ball_sports") ? (
          <div className="animate-fade-up mt-4 rounded-[20px] bg-sand p-4">
            <p className="mb-3 text-[13px] font-semibold text-ink2">{p.ballSports}</p>
            <div className="flex flex-wrap gap-2">
              <ChipSet entries={BALL_SPORTS} selected={value.specialties} onToggle={toggleSpecialty} testPrefix="ball" />
            </div>
          </div>
        ) : null}
        {value.specialties.includes("contact_sports") ? (
          <div className="animate-fade-up mt-4 rounded-[20px] bg-sand p-4">
            <p className="mb-3 text-[13px] font-semibold text-ink2">{p.contactSports}</p>
            <div className="flex flex-wrap gap-2">
              <ChipSet entries={CONTACT_SPORTS} selected={value.specialties} onToggle={toggleSpecialty} testPrefix="contact" />
            </div>
          </div>
        ) : null}
        {value.otherSpecialtiesOn ? (
          <label className="animate-fade-up mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-ink2">{p.otherSpecialties}</span>
            <Input
              maxLength={240}
              value={value.otherSpecialties}
              onChange={(event) => onChange({ otherSpecialties: event.target.value })}
              placeholder={p.otherSpecialtiesPlaceholder}
              data-testid="specialty-other-input"
            />
          </label>
        ) : null}
      </FieldGroup>

      <FieldGroup id="field-languages" label={p.languages} {...control("languages")}>
        <div className="flex flex-wrap gap-2">
          <ChipSet entries={COACH_LANGUAGES} selected={value.languages} onToggle={toggleLanguage} testPrefix="language" />
          <Chip active={value.otherLanguagesOn} onClick={() => onChange({ otherLanguagesOn: !value.otherLanguagesOn })} data-testid="language-other">
            {value.otherLanguagesOn ? <Check size={14} strokeWidth={3} aria-hidden /> : null}
            {p.other}
          </Chip>
        </div>
        {value.otherLanguagesOn ? (
          <label className="animate-fade-up mt-4 block">
            <span className="mb-1.5 block text-[13px] font-semibold text-ink2">{p.otherLanguages}</span>
            <Input
              maxLength={160}
              value={value.otherLanguages}
              onChange={(event) => onChange({ otherLanguages: event.target.value })}
              placeholder={p.otherLanguagesPlaceholder}
              data-testid="language-other-input"
            />
          </label>
        ) : null}
      </FieldGroup>
    </div>
  );
}
