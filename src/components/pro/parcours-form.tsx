"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { saveParcoursAction } from "@/lib/actions/pro";
import { useI18n } from "@/lib/i18n/client";
import { PARCOURS_KEYS, ParcoursEditor } from "./parcours-editor";
import { languagesToStore, specialtiesToStore, type FieldFlags, type ParcoursValue } from "./profile-draft";

/** « Parcours professionnel » in the settings: the editor and its own save button. */
export function ParcoursForm({ initial, initialFlags }: { initial: ParcoursValue; initialFlags: FieldFlags }) {
  const { t } = useI18n();
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [flags, setFlags] = useState(initialFlags);
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      const result = await saveParcoursAction({
        palmares: value.palmares,
        interventions: value.interventions,
        specialties: specialtiesToStore(value),
        languages: languagesToStore(value),
        hidden: flags.hidden.filter((key) => (PARCOURS_KEYS as readonly string[]).includes(key)),
        skipped: flags.skipped.filter((key) => (PARCOURS_KEYS as readonly string[]).includes(key)),
      });
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        return;
      }
      toast.success(t.pro.parcours.saved);
      router.refresh();
    });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      data-testid="parcours-form"
    >
      <ParcoursEditor value={value} onChange={(patch) => setValue((current) => ({ ...current, ...patch }))} flags={flags} onFlags={setFlags} />
      <Button type="submit" loading={pending} className="mt-7" data-testid="parcours-save">
        {t.pro.parcours.save}
      </Button>
    </form>
  );
}
