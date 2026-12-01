import type { ReactNode } from "react";
import { PageFade } from "@/components/ui/page-fade";
import { Settings } from "lucide-react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteTabBar } from "@/components/site/site-tab-bar";
import { EmptyState } from "@/components/ui/misc";
import { getShellData } from "@/lib/data/shell";
import { isSupabaseConfigured } from "@/lib/env";
import { getI18n } from "@/lib/i18n/server";

/**
 * Chrome of BoldUP, the athletes' side: the header on top, the tab bar on phones
 * (Accueil · Coachs · Carte · Agenda · Profil). The content leaves room for the bar.
 */
export default async function SiteLayout({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured) {
    const { t } = await getI18n();
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl items-center px-6">
        <EmptyState icon={Settings} title={t.common.setup.title} text={t.common.setup.text} className="w-full" />
      </main>
    );
  }
  const { user, unreadMessages } = await getShellData();
  return (
    <>
      <SiteHeader />
      <main id="contenu" className="min-h-[calc(100dvh-64px)] pb-[calc(62px+env(safe-area-inset-bottom))] md:min-h-[calc(100dvh-72px)] md:pb-0">
        <PageFade>{children}</PageFade>
      </main>
      <SiteTabBar role={user?.role ?? null} unreadMessages={unreadMessages} />
    </>
  );
}
