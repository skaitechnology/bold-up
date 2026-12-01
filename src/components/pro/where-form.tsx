"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { saveWhereAction } from "@/lib/actions/pro";
import { useI18n } from "@/lib/i18n/client";
import type { FieldFlags, WhereValue } from "./profile-draft";
import { WHERE_KEYS, WhereEditor } from "./where-editor";

/** « Où coachez-vous ? » in the settings: the editor and its own save button. */
export function WhereForm({ initial, initialFlags }: { initial: WhereValue; initialFlags: FieldFlags }) {
  const { t } = useI18n();
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [flags, setFlags] = useState(initialFlags);
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      const result = await saveWhereAction({
        place: value.placeChanged ? value.place : null,
        formats: value.formats,
        travelModes: value.travelModes,
        departments: value.departments,
        radius: value.radius,
        school: value.school,
        hidden: flags.hidden.filter((key) => (WHERE_KEYS as readonly string[]).includes(key)),
        skipped: flags.skipped.filter((key) => (WHERE_KEYS as readonly string[]).includes(key)),
      });
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        return;
      }
      setValue((current) => ({ ...current, placeChanged: false }));
      toast.success(t.pro.where.saved);
      router.refresh();
    });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      data-testid="location-form"
    >
      <WhereEditor value={value} onChange={(patch) => setValue((current) => ({ ...current, ...patch }))} flags={flags} onFlags={setFlags} />
      <Button type="submit" loading={pending} className="mt-7" data-testid="location-save">
        {t.pro.where.save}
      </Button>
    </form>
  );
}
