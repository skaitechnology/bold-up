import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { getShellData } from "@/lib/data/shell";
import { getI18n } from "@/lib/i18n/server";
import { LanguageSwitch } from "./language-switch";
import { ProMark } from "./site-pro-mark";

/**
 * Footer of the athletes' side: the promise in large type, where to go, the way to
 * BoldUP Pro for coaches, and the legal pages. Black on black, separated by hairlines.
 */
export async function SiteFooter() {
  const [{ t }, { user }] = await Promise.all([getI18n(), getShellData()]);
  const f = t.common.footer;
  const nav = t.common.nav;
  const isCoach = user?.role === "coach";
  const proHref = isCoach ? "/pro" : user ? "/devenir-coach" : "/inscription?role=coach";
  const link = "inline-flex min-h-9 items-center text-[14.5px] text-muted transition-colors hover:text-ink";
  const explore = [
    { href: "/recherche", label: nav.findCoach },
    { href: "/carte", label: nav.map },
    { href: "/evenements", label: nav.events },
    { href: "/clubs", label: nav.clubs },
    { href: "/street-workout", label: nav.streetWorkout },
    { href: "/salles", label: nav.venues },
    { href: "/salles?type=shop", label: nav.shops },
  ];

  return (
    <footer className="border-t border-line bg-base">
      <div className="mx-auto max-w-[1320px] px-6 pb-10 pt-14 md:px-8 md:pb-12 md:pt-20">
        <p className="display text-[36px] text-ink md:text-[72px]">
          <span className="block">{f.slogan1}</span>
          <span className="block text-volt">{f.slogan2}</span>
        </p>

        <div className="mt-12 grid gap-x-10 gap-y-12 border-t border-line pt-10 md:mt-16 md:grid-cols-[1.3fr_1fr_1.2fr_0.8fr] md:pt-12">
          <div>
            <Logo size="lg" />
            <p className="mt-5 max-w-sm text-[14.5px] leading-relaxed text-muted">{f.about}</p>
            <p className="mt-3 text-[13px] font-medium text-ink2">{f.launch}</p>
          </div>

          <nav aria-label={f.explore}>
            <p className="eyebrow text-faint">{f.explore}</p>
            <ul className="mt-4 space-y-0.5">
              {explore.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={link}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="eyebrow text-faint">{f.forCoaches}</p>
            <Link
              href={proHref}
              className="press group mt-4 block rounded-[24px] border border-line2 p-5 transition-colors hover:border-volt-line focus-visible:!rounded-[24px]"
              data-testid="footer-pro"
            >
              <span className="flex items-center justify-between gap-3">
                <ProMark className="text-[22px]" />
                <ArrowUpRight size={19} aria-hidden className="shrink-0 text-muted transition-[color,translate] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-volt" />
              </span>
              <span className="mt-3 block text-[13.5px] leading-relaxed text-muted">{f.proText}</span>
              <span className="mt-4 block text-[13.5px] font-semibold text-ink">{isCoach ? nav.proOpen : f.becomeCoach}</span>
            </Link>
          </div>

          <nav aria-label={f.legal}>
            <p className="eyebrow text-faint">{f.legal}</p>
            <ul className="mt-4 space-y-0.5">
              <li>
                <Link href="/confidentialite" className={link}>
                  {f.privacy}
                </Link>
              </li>
              <li>
                <Link href="/conditions" className={link}>
                  {f.terms}
                </Link>
              </li>
              {user ? null : (
                <li>
                  <Link href="/connexion" className={link}>
                    {nav.login}
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-5 border-t border-line pt-6 md:flex-row md:items-center md:justify-between">
          <p className="text-[12.5px] leading-relaxed text-faint">
            {f.rights(new Date().getFullYear())} · {f.mapCredit}
          </p>
          <LanguageSwitch />
        </div>
      </div>
    </footer>
  );
}
