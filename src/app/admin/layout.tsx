import type { Metadata } from "next";
import { PageFade } from "@/components/ui/page-fade";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, LogOut } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { signOutAction } from "@/lib/actions/auth";
import { requireAdmin } from "@/lib/auth/session";
import { countReportedReviews } from "@/lib/data/admin";
import { initials } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: { default: t.common.nav.admin, template: `%s · ${t.common.nav.admin} · BoldUP` }, robots: { index: false, follow: false } };
}

/** Back office: a side navigation on desktop, a row of pills under the header on phones. Hairlines, volt for what waits. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Server-side gate: anyone who is not an admin gets a 404 before anything renders.
  const user = await requireAdmin();
  const [{ t }, supabase] = await Promise.all([getI18n(), createClient()]);
  const [{ count }, reported] = await Promise.all([
    supabase.from("coach_profiles").select("id", { count: "exact", head: true }).eq("verification_status", "awaiting_review"),
    countReportedReviews(),
  ]);
  const pending = count ?? 0;
  const tag = <span className="rounded-full px-2 py-[3px] text-[9.5px] font-bold uppercase leading-none tracking-[0.14em] text-ink2 ring-1 ring-inset ring-line2">{t.common.nav.admin}</span>;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-4 py-6 lg:flex">
        <div className="flex flex-col items-start gap-3 px-2">
          <Logo href="/admin" />
          {tag}
        </div>
        <div className="mt-9 flex-1">
          <AdminNav pending={pending} reported={reported} orientation="vertical" />
        </div>
        <Link href="/" className="press mb-4 flex h-11 items-center justify-between gap-2.5 rounded-2xl px-3.5 text-[14px] font-medium text-muted transition-colors hover:bg-sand hover:text-ink focus-visible:!rounded-2xl">
          {t.admin.nav.backToSite}
          <ArrowUpRight size={16} aria-hidden />
        </Link>
        <div className="flex items-center gap-3 border-t border-line px-2 pt-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand2 font-display text-[12px] font-bold text-ink ring-1 ring-inset ring-line2">{initials(user.fullName || user.email)}</span>
          <p className="min-w-0 flex-1 truncate text-[12.5px] text-muted">{user.email}</p>
        </div>
        <div className="mt-4 flex items-center justify-between px-1">
          <ThemeToggle />
          <form action={signOutAction}>
            <button
              type="submit"
              aria-label={t.common.nav.logout}
              title={t.common.nav.logout}
              className="press inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-sand hover:text-ink focus-visible:!rounded-full"
              data-testid="logout"
            >
              <LogOut size={18} aria-hidden />
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 border-b border-line bg-base/85 backdrop-blur-xl lg:hidden">
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <span className="flex min-w-0 items-center gap-2.5">
              <Logo href="/admin" size="sm" />
              {tag}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <ThemeToggle />
              <form action={signOutAction}>
                <button type="submit" aria-label={t.common.nav.logout} className="press inline-flex h-10 w-10 items-center justify-center rounded-full text-ink2 transition-colors hover:bg-sand focus-visible:!rounded-full">
                  <LogOut size={18} aria-hidden />
                </button>
              </form>
            </div>
          </div>
          <AdminNav pending={pending} reported={reported} orientation="horizontal" />
        </header>
        <main id="contenu" className="mx-auto w-full max-w-[1240px] px-5 pb-20 pt-7 md:px-10 md:pt-12">
          <PageFade>{children}</PageFade>
        </main>
      </div>
    </div>
  );
}
