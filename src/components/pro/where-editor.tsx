"use client";

import { Building2, Car, Check, Dumbbell, Home, MonitorSmartphone, TrainFront, Trees, type LucideIcon } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { CityCombobox } from "@/components/site/city-combobox";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/field";
import { COACH_PLACE_FORMATS, TRAVEL_MODES, TRAVEL_RADII_KM, departmentName, type CoachFieldKey, type CoachPlaceFormat, type TravelMode } from "@/lib/domain";
import { useI18n } from "@/lib/i18n/client";
import { FieldGroup, MissingMark, RequirementTags } from "./controls";
import { IdfMap } from "./idf-map";
import type { FieldFlags, WhereValue } from "./profile-draft";

export const WHERE_KEYS = ["formats", "travel_modes", "departments", "radius", "school"] as const satisfies readonly CoachFieldKey[];

const FORMAT_ICONS: Record<CoachPlaceFormat, LucideIcon> = { gym: Dumbbell, home: Home, outdoor: Trees, online: MonitorSmartphone, company: Building2 };
const TRAVEL_ICONS: Record<TravelMode, LucideIcon> = { car: Car, transit: TrainFront };

/**
 * « Où coachez-vous ? »: the town, the formats, how the coach travels, the départements,
 * the radius and the school, with the sentence athletes will read. Controlled.
 */
export function WhereEditor({
  value,
  onChange,
  flags,
  onFlags,
  missing = [],
  cityInputId = "coach-city",
  showRequirement,
}: {
  value: WhereValue;
  onChange: (patch: Partial<WhereValue>) => void;
  flags: FieldFlags;
  onFlags: (next: FieldFlags) => void;
  /** Required fields still empty (onboarding): `city`, `formats`, `departments`. */
  missing?: readonly string[];
  cityInputId?: string;
  /** Onboarding: says in words which fields are required. */
  showRequirement?: boolean;
}) {
  const { t, locale } = useI18n();
  const w = t.pro.where;
  const toggleIn = (list: CoachFieldKey[], key: CoachFieldKey) => (list.includes(key) ? list.filter((item) => item !== key) : [...list, key]);
  const hidden = (key: CoachFieldKey) => flags.hidden.includes(key);
  const skipped = (key: CoachFieldKey) => flags.skipped.includes(key);
  const hide = (key: CoachFieldKey) => () => onFlags({ ...flags, hidden: toggleIn(flags.hidden, key) });
  const skip = (key: CoachFieldKey) => () => onFlags({ ...flags, skipped: toggleIn(flags.skipped, key) });

  const required = showRequirement ? (["required"] as const) : undefined;
  const optional = showRequirement ? (["optional"] as const) : undefined;

  const toggleFormat = (key: CoachPlaceFormat) =>
    onChange({ formats: value.formats.includes(key) ? value.formats.filter((item) => item !== key) : COACH_PLACE_FORMATS.map((format) => format.key).filter((item) => item === key || value.formats.includes(item)) });
  const toggleTravel = (key: TravelMode) =>
    onChange({ travelModes: value.travelModes.includes(key) ? value.travelModes.filter((item) => item !== key) : TRAVEL_MODES.map((mode) => mode.key).filter((item) => item === key || value.travelModes.includes(item)) });
  const radii = [...new Set([...TRAVEL_RADII_KM, value.radius])].sort((a, b) => a - b);

  // ---- the sentence athletes will read (hidden parts are left out, as on the public profile)
  const inWord = locale === "fr" ? "in_fr" : "in_en";
  const parts: { key: string; node: ReactNode }[] = [];
  if (!hidden("formats")) {
    const list = COACH_PLACE_FORMATS.filter((format) => value.formats.includes(format.key)).map((format) => format[inWord]);
    parts.push({ key: "formats", node: list.length ? <>{w.summaryFormats} <strong className="font-semibold text-ink">{list.join(", ")}</strong></> : w.summaryNoFormats });
  }
  if (!hidden("travel_modes")) {
    const list = TRAVEL_MODES.filter((mode) => value.travelModes.includes(mode.key)).map((mode) => mode[inWord]);
    parts.push({
      key: "travel",
      node: skipped("travel_modes") ? w.summaryTravelSkipped : list.length ? <>{w.summaryTravel} <strong className="font-semibold text-ink">{list.join(w.summaryAnd)}</strong></> : w.summaryNoTravel,
    });
  }
  if (!hidden("departments")) {
    parts.push({
      key: "zone",
      node: value.departments.length ? <>{w.summaryZone} <strong className="font-semibold text-ink">{value.departments.map(departmentName).join(", ")}</strong></> : w.summaryNoZone,
    });
  }
  if (!hidden("radius")) parts.push({ key: "radius", node: <>{w.summaryRadius} <strong className="font-semibold text-ink">{value.radius} km</strong></> });
  if (!hidden("school") && !skipped("school") && value.school.trim()) parts.push({ key: "school", node: w.summarySchool });
  const hiddenCount = WHERE_KEYS.filter((key) => hidden(key)).length;

  return (
    <div className="space-y-8">
      <div id="field-city" className="scroll-mt-28" data-missing={missing.includes("city") ? "true" : undefined}>
        <label htmlFor={cityInputId} className="block text-[15px] font-semibold text-ink">
          {w.city}
          {missing.includes("city") ? <MissingMark /> : null}
        </label>
        {required ? <RequirementTags kinds={required} className="mt-0.5 flex" /> : null}
        <p className="mt-0.5 max-w-xl text-[13px] leading-snug text-muted">{w.cityHint}</p>
        <CityCombobox
          value={value.place}
          onChange={(place) => onChange({ place: { name: place.name, postcode: place.postcode, lat: place.lat, lng: place.lng }, placeChanged: true })}
          allowLocate={false}
          inputId={cityInputId}
          className="mt-3 max-w-md"
        />
      </div>

      <FieldGroup id="field-formats" requirement={required} label={w.formats} hint={w.formatsHint} missing={missing.includes("formats")} hidden={hidden("formats")} onHide={hide("formats")}>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {COACH_PLACE_FORMATS.map((format) => {
            const Icon = FORMAT_ICONS[format.key];
            const active = value.formats.includes(format.key);
            return (
              <Chip key={format.key} active={active} onClick={() => toggleFormat(format.key)} className="!h-12 justify-start sm:justify-center" data-testid={`format-${format.key}`}>
                {active ? <Check size={15} strokeWidth={3} aria-hidden /> : <Icon size={16} aria-hidden />}
                <span>{format[locale]}</span>
              </Chip>
            );
          })}
        </div>
      </FieldGroup>

      <FieldGroup id="field-travel" requirement={optional} label={w.travel} hidden={hidden("travel_modes")} onHide={hide("travel_modes")} skipped={skipped("travel_modes")} onSkip={skip("travel_modes")}>
        <div className="flex flex-wrap gap-2">
          {TRAVEL_MODES.map((mode) => {
            const Icon = TRAVEL_ICONS[mode.key];
            const active = value.travelModes.includes(mode.key);
            return (
              <Chip key={mode.key} active={active} onClick={() => toggleTravel(mode.key)} data-testid={`travel-${mode.key}`}>
                {active ? <Check size={14} strokeWidth={3} aria-hidden /> : <Icon size={15} aria-hidden />}
                {mode[locale]}
              </Chip>
            );
          })}
        </div>
      </FieldGroup>

      <FieldGroup id="field-departments" requirement={required} label={w.departments} hint={w.departmentsHint} missing={missing.includes("departments")} hidden={hidden("departments")} onHide={hide("departments")}>
        <IdfMap value={value.departments} onChange={(departments) => onChange({ departments })} invalid={missing.includes("departments")} />
      </FieldGroup>

      <FieldGroup id="field-radius" requirement={optional} label={w.radius} hidden={hidden("radius")} onHide={hide("radius")}>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={w.radius}>
          {radii.map((km) => (
            <Chip key={km} active={value.radius === km} onClick={() => onChange({ radius: km })} role="radio" aria-checked={value.radius === km} data-testid={`radius-${km}`}>
              {km} km
            </Chip>
          ))}
        </div>
      </FieldGroup>

      <FieldGroup id="field-school" requirement={optional} label={w.school} hidden={hidden("school")} onHide={hide("school")} skipped={skipped("school")} onSkip={skip("school")}>
        <Input
          maxLength={120}
          value={value.school}
          onChange={(event) => onChange({ school: event.target.value })}
          placeholder={w.schoolPlaceholder}
          aria-label={w.school}
          autoCapitalize="none"
          className="max-w-md"
          data-testid="where-school"
        />
      </FieldGroup>

      <div className="rounded-[20px] border border-volt-line bg-volt-soft px-4 py-3.5 text-[14px] leading-relaxed text-ink2" aria-live="polite" data-testid="where-summary">
        <span className="font-semibold text-volt">{w.summaryLead}</span>{" "}
        {parts.map((part, index) => (
          <Fragment key={part.key}>
            {index > 0 ? " · " : null}
            {part.node}
          </Fragment>
        ))}
        {hiddenCount > 0 ? <span className="mt-1 block text-[12.5px] text-muted">{w.summaryHidden(hiddenCount)}</span> : null}
      </div>
    </div>
  );
}
