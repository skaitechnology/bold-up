import Link from "next/link";
import { clsx } from "clsx";
import { ArrowUpRight, Bell, Map as MapIcon, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { getShellData } from "@/lib/data/shell";
import { getI18n } from "@/lib/i18n/server";
import { LanguageSwitch } from "./language-switch";
import { NavGroup, NavLink } from "./nav-link";
import { ProMark } from "./site-pro-mark";
import { UserMenu } from "./user-menu";

/** Round header button (messages, notifications) with a volt dot when something is unread. */
function IconLink({ href, label, unread, unreadLabel, children }: { href: string; label: string; unread: number; unreadLabel: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={unread > 0 ? `${label} · ${unread} ${unreadLabel.toLowerCase()}` : label}
      title={label}
      className="press relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink2 transition-colors hover:bg-sand hover:text-ink focus-visible:!rounded-full"
    >
      {children}
      {unread > 0 ? <span aria-hidden className="animate-scale-in absolute right-[9px] top-[9px] h-[9px] w-[9px] rounded-full bg-volt ring-2 ring-black" data-testid="unread-dot" /> : null}
    </Link>
  );
}

/**
 * Header of BoldUP (the athletes' side). Desktop: the logo, the sections (the map first,
 * the places under one word), the way to BoldUP Pro for coaches, the language, then
 * messages, notifications and the account. Phones keep the logo, the two inboxes and the
 * account: the sections are in the tab bar.
 */
export async function SiteHeader() {
  const [{ t }, { user, unreadNotifications, unreadMessages }] = await Promise.all([getI18n(), getShellData()]);
  const nav = t.common.nav;
  const also = t.places.also;
  const isCoach = user?.role === "coach";
  const proHref = isCoach ? "/pro" : user ? "/devenir-coach" : "/inscription?role=coach";

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-black/80 backdrop-blur-xl">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-volt focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-black"
      >
        {nav.skip}
      </a>
      <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-3 px-4 md:h-[72px] md:px-8">
        <Logo />
        <nav aria-label={nav.menu} className="ml-3 hidden items-center md:flex lg:ml-6">
          <NavLink href="/carte" featured>
            <MapIcon size={16} aria-hidden className="text-volt" />
            {nav.map}
          </NavLink>
          <NavLink href="/coachs" match={["/coachs", "/coach"]}>
            {nav.coaches}
          </NavLink>
          <NavLink href="/evenements" match={["/evenements", "/evenement"]}>
            {nav.events}
          </NavLink>
          <NavGroup
            label={nav.places}
            items={[
              { href: "/clubs", match: ["/clubs", "/club"], label: also.clubs, text: also.clubsText, icon: <PlaceIcon category="club" size={18} /> },
              { href: "/street-workout", match: ["/street-workout"], label: also.spots, text: also.spotsText, icon: <PlaceIcon category="street_workout" size={18} /> },
              { href: "/salles", match: ["/salles", "/salle"], label: also.venues, text: also.venuesText, icon: <PlaceIcon category="gym" size={18} /> },
              { href: "/salles?type=shop", label: also.shops, text: also.shopsText, icon: <PlaceIcon category="shop" size={18} /> },
            ]}
          />
          {user?.role === "customer" ? (
            <NavLink href="/reservations" className="hidden lg:inline-flex">
              {nav.agenda}
            </NavLink>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          {user?.role !== "admin" ? (
            <Link
              href={proHref}
              aria-label={isCoach ? nav.proOpen : nav.proJoin}
              className="press group mr-1.5 hidden h-10 shrink-0 items-center gap-2.5 rounded-full border border-line2 pl-4 pr-3 transition-colors hover:border-volt-line focus-visible:!rounded-full xl:inline-flex"
              data-testid="pro-entry"
            >
              {isCoach ? null : (
                <span className="whitespace-nowrap text-[12.5px] font-medium text-muted transition-colors group-hover:text-ink2">{nav.proQuestion}</span>
              )}
              <ProMark className="text-[14.5px]" />
              <ArrowUpRight size={15} aria-hidden className="text-muted transition-[color,translate] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-volt" />
            </Link>
          ) : null}
          {/* signed in, phones find the language in the account menu: the header keeps the inboxes */}
          <span className={clsx("mr-1", user && "hidden md:block")}>
            <LanguageSwitch />
          </span>
          {user ? (
            <>
              <IconLink href={isCoach ? "/pro/messages" : "/messages"} label={nav.messages} unread={user.role === "admin" ? 0 : unreadMessages} unreadLabel={nav.unread}>
                <MessageCircle size={20} strokeWidth={1.9} aria-hidden />
              </IconLink>
              <IconLink href="/notifications" label={nav.notifications} unread={unreadNotifications} unreadLabel={nav.unread}>
                <Bell size={20} strokeWidth={1.9} aria-hidden />
              </IconLink>
              <span className="ml-1">
                <UserMenu name={user.fullName} email={user.email} role={user.role} unreadMessages={unreadMessages} />
              </span>
            </>
          ) : (
            <>
              <span className="hidden lg:block">
                <ButtonLink href="/connexion" variant="ghost" size="sm">
                  {nav.login}
                </ButtonLink>
              </span>
              <span className="hidden lg:block">
                <ButtonLink href="/inscription" size="sm">
                  {nav.signup}
                </ButtonLink>
              </span>
              <span className="lg:hidden">
                <ButtonLink href="/connexion" size="sm">
                  {nav.login}
                </ButtonLink>
              </span>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
