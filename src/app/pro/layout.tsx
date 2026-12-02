import type { Metadata } from "next";
import { PageFade } from "@/components/ui/page-fade";
import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ProHeaderLinks, ProSidebarNav, ProTabBar, type ProCounts } from "@/components/pro/pro-nav";
import { Avatar } from "@/components/ui/misc";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { signOutAction } from "@/lib/actions/auth";
import { mustOnboard } from "@/lib/auth/destination";
import { getCoachAccess, requireCoach } from "@/lib/auth/session";
import { countProNotifications, getOwnCoach } from "@/lib/data/pro";
import { getShellData } from "@/lib/data/shell";
import { documentNeedsAction } from "@/lib/domain";
import { getI18n } from "@/lib/i18n/server";
import { mediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: { default: "BoldUP Pro", template: "%s · BoldUP Pro" }, robots: { index: false } };
}

/**
 * BoldUP Pro, the coaches' side. Phones: logo, theme and one bell on top, the tabs at the
 * bottom. From 1024 px: a side navigation. A coach who was never verified only sees the
 * onboarding, so the frame is reduced to the logo, the theme and the way out; which pages they
 * may open is decided by each page (`requireActiveCoach`).
 */
export default async function ProLayout({ children }: { children: ReactNode }) {
  const user = await requireCoach();
  const [{ t }, access] = await Promise.all([getI18n(), getCoachAccess(user.id)]);

  if (mustOnboard(access)) {
    return (
      <div className="min-h-dvh bg-base">
        <header className="sticky top-0 z-40 border-b border-line bg-base/85 backdrop-blur-xl">
          <div className="mx-auto flex h-[60px] max-w-[1080px] items-center justify-between pl-5 pr-2.5 md:px-10">
            <Logo pro href="/pro/bienvenue" size="sm" />
            <div className="flex items-center gap-1">
              <ThemeToggle className="!h-11 !w-11" />
              <LogoutButton label={t.common.nav.logout} />
            </div>
          </div>
        </header>
        <main id="contenu" className="mx-auto w-full max-w-[1080px] px-5 pb-20 pt-7 md:px-10 md:pt-10">
          <PageFade>{children}</PageFade>
        </main>
      </div>
    );
  }

  const supabase = await createClient();
  const [coach, shell, notifications, documents] = await Promise.all([
    getOwnCoach(user.id),
    getShellData(),
    countProNotifications(user.id),
    supabase.from("coach_documents").select("status").eq("coach_id", user.id),
  ]);
  const counts: ProCounts = {
    messages: shell.unreadMessages,
    documents: (documents.data ?? []).filter((document) => documentNeedsAction(document.status)).length,
    notifications,
  };
  const name = coach?.display_name || user.fullName || user.email;

  return (
    <div className="min-h-dvh bg-base lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      {/* desktop side navigation */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-4 py-6 lg:flex">
        <div className="px-2">
          <Logo pro href="/pro" />
        </div>
        <div className="mt-9 flex-1 overflow-y-auto">
          <ProSidebarNav counts={counts} />
        </div>
        {coach ? (
          <Link href={`/coach/${coach.slug}`} className="press mb-3 flex items-center gap-3 rounded-[20px] bg-sand p-3 hover:bg-sand2" data-testid="public-profile-link">
            <Avatar src={mediaUrl(coach.photo_path)} name={name} size={40} className="grayscale" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold text-ink">{name}</span>
              <span className="flex items-center gap-1 text-[12px] text-muted">
                <span className="truncate">{t.pro.nav.publicProfile}</span>
                <ExternalLink size={11} aria-hidden className="shrink-0" />
              </span>
            </span>
          </Link>
        ) : null}
        <div className="flex items-center justify-between gap-2 px-1">
          <ThemeToggle />
          <LogoutButton label={t.common.nav.logout} />
        </div>
      </aside>

      <div className="min-w-0">
        {/* phone top bar */}
        <header className="sticky top-0 z-40 flex h-[60px] items-center justify-between border-b border-line bg-base/85 pl-5 pr-2.5 backdrop-blur-xl lg:hidden">
          <Logo pro href="/pro" size="sm" />
          <ProHeaderLinks counts={counts} />
        </header>
        <main id="contenu" className="mx-auto w-full max-w-[1080px] px-5 pb-[calc(96px+env(safe-area-inset-bottom))] pt-7 md:px-10 md:pt-10 lg:px-12 lg:pb-20 lg:pt-12">
          <PageFade>{children}</PageFade>
        </main>
      </div>
      <ProTabBar counts={counts} />
    </div>
  );
}

function LogoutButton({ label }: { label: string }) {
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        aria-label={label}
        title={label}
        className="press inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-sand hover:text-ink"
        data-testid="logout"
      >
        <LogOut size={18} aria-hidden />
      </button>
    </form>
  );
}
