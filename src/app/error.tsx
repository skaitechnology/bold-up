"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { Button, buttonClass } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  return (
    <main className="bg-night flex min-h-[80dvh] flex-col items-center justify-center px-6 py-16 text-center">
      <LogoMark size={56} />
      <p className="eyebrow mt-10 text-danger">{t.common.errorPage.eyebrow}</p>
      <h1 className="display mt-4 max-w-[16ch] text-[38px] text-ink md:text-[56px]">{t.common.errorPage.title}</h1>
      <p className="mt-5 max-w-sm text-[15.5px] leading-relaxed text-muted">{t.common.errorPage.text}</p>
      <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={reset} icon={RotateCcw} size="lg">
          {t.common.actions.retry}
        </Button>
        <Link href="/" className={buttonClass({ variant: "secondary", size: "lg" })}>
          {t.common.notFound.cta}
        </Link>
      </div>
    </main>
  );
}
