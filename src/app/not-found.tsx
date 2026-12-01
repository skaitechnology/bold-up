import { ArrowRight, Map as MapIcon } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <main className="bg-night relative isolate flex min-h-dvh flex-col overflow-hidden px-6 py-6 md:px-12 md:py-8">
      <Logo />
      {/* the figure is the decoration: very large, very faint, behind the message */}
      <p aria-hidden className="stat pointer-events-none absolute left-1/2 top-1/2 -z-10 -translate-x-1/2 -translate-y-1/2 select-none text-[52vw] text-white/[0.045] md:text-[420px]">
        404
      </p>
      <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
        <p className="eyebrow text-volt">{t.common.notFound.eyebrow}</p>
        <h1 className="display mt-4 max-w-[14ch] text-[42px] text-ink md:text-[72px]">{t.common.notFound.title}</h1>
        <p className="mt-5 max-w-sm text-[15.5px] leading-relaxed text-muted">{t.common.notFound.text}</p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href="/" size="lg" iconRight={ArrowRight}>
            {t.common.notFound.cta}
          </ButtonLink>
          <ButtonLink href="/carte" size="lg" variant="secondary" icon={MapIcon}>
            {t.common.nav.map}
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
