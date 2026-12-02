import type { Metadata } from "next";
import { CircleHelp } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { requireActiveCoach } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.shell.soonLabel };
}

/** A section that is not open yet: the screen says so and nothing more. */
export default async function ProSoonPage() {
  await requireActiveCoach("/pro/suivi");
  const { t } = await getI18n();
  const s = t.pro.shell;
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center text-center" data-testid="pro-soon-page">
      <CircleHelp size={44} strokeWidth={1.5} className="text-faint" aria-hidden />
      <h1 className="display mt-6 text-[36px] text-ink md:text-[54px]">{s.soon}</h1>
      <p className="mt-3 text-[15px] text-muted">{s.soonText}</p>
      <ButtonLink href="/pro" variant="secondary" className="mt-8">
        {s.soonBack}
      </ButtonLink>
    </div>
  );
}
