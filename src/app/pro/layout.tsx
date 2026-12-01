import type { Metadata } from "next";
import { PageFade } from "@/components/ui/page-fade";
import Link from "next/link";
import type { ReactNode } from "react";
import { Bell, ExternalLink, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ProHeaderLinks, ProSidebarNav, ProTabBar, type ProCounts } from "@/components/pro/pro-nav";
import { LanguageSwitch } from "@/components/site/language-switch";
import { Avatar } from "@/components/ui/misc";
import { signOutAction } from "@/lib/actions/auth";
import { requireCoach } from "@/lib/auth/session";
import { getOwnCoach } from "@/lib/data/pro";
import { getShellData } from "@/lib/data/shell";
import { documentNeedsAction } from "@/lib/domain";
import { getI18n } from "@/lib/i18n/server";
import { mediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: { default: "BoldUP Pro", template: "%s · BoldUP Pro" }, robots: { index: false } };
}

/**
 * BoldUP Pro, the coaches' side. Phones: the logo and three shortcuts on top (requests,
 * messages, notifications), the three tabs of the prototype at the bottom. From 1024 px:
 * a side navigation that lists every screen.
 */
export default async function ProLayout({ children }: { children: ReactNode }) {
  const user = await requireCoach();
  const [{ t }, coach, shell, supabase] = await Promise.all([getI18n(), getOwnCoach(user.id), getShellData(), createClient()]);
  const [requests, documents] = await Promise.all([
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("coach_id", user.id)
      .eq("status", "requested")
      .gt("starts_at", new Date().toISOString()),
    supabase.from("coach_documents").select("status").eq("coach_id", user.id),
  ]);
  const counts: ProCounts = {
    requests: requests.count ?? 0,
    messages: shell.unreadMessages,
    documents: (documents.data ?? []).filter((document) => documentNeedsAction(document.status)).length,
    notifications: shell.unreadNotifications,
  };
  const name = coach?.display_name || user.fullName || user.email;
  const s = t.pro.shell;

  return (
    <div className="min-h-dvh bg-black lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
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
          <LanguageSwitch />
          <div className="flex items-center gap-0.5">
            <Link
              href="/pro/notifications"
              aria-label={s.notificationsCount(counts.notifications)}
              title={s.notificationsCount(counts.notifications)}
              className="press relative inline-flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-sand hover:text-ink"
            >
              <Bell size={18} aria-hidden />
              {counts.notifications > 0 ? <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-volt ring-2 ring-black" /> : null}
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                aria-label={t.common.nav.logout}
                title={t.common.nav.logout}
                className="press inline-flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-sand hover:text-ink"
                data-testid="logout"
              >
                <LogOut size={18} aria-hidden />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* phone top bar */}
        <header className="sticky top-0 z-40 flex h-[60px] items-center justify-between border-b border-line bg-black/85 pl-5 pr-2.5 backdrop-blur-xl lg:hidden">
          <Logo pro href="/pro" size="sm" />
          <ProHeaderLinks counts={counts} />
        </header>
        <main id="contenu" className="mx-auto w-full max-w-[1080px] px-5 pb-[calc(96px+env(safe-area-inset-bottom))] pt-7 md:px-10 md:pt-10 lg:px-12 lg:pb-20 lg:pt-12">
          <PageFade>{children}</PageFade>
        </main>
      </div>
      <ProTabBar />
    </div>
  );
}
