"use client";

import { CalendarDays, House, LayoutDashboard, Map as MapIcon, ShieldCheck, UserRound, Users } from "lucide-react";
import type { UserRole } from "@/lib/auth/session";
import { useI18n } from "@/lib/i18n/client";
import { TabBar, type TabItem } from "./tab-bar";

/**
 * Phone navigation of BoldUP: Accueil · Coachs · Carte · Agenda · Profil, the map raised in
 * the middle. The last two tabs follow who is signed in: a coach goes to BoldUP Pro, an
 * administrator to the back office, a visitor to the sign-in screen. Messages and
 * notifications live in the header, one tap away from every screen.
 */
export function SiteTabBar({ role }: { role: UserRole | null; unreadMessages?: number }) {
  const { t } = useI18n();
  const nav = t.common.nav;
  const home: TabItem = { href: "/", label: nav.home, icon: House, exact: true };
  const coaches: TabItem = { href: "/coachs", label: nav.coaches, icon: Users, match: ["/coachs", "/coach"] };
  const map: TabItem = { href: "/carte", label: nav.map, icon: MapIcon, featured: true };
  const agenda: TabItem = { href: "/reservations", label: nav.agenda, icon: CalendarDays };
  const profile: TabItem = { href: "/compte", label: nav.profile, icon: UserRound, match: ["/compte", "/favoris"] };

  let items: TabItem[];
  if (role === "coach") {
    // a coach's sessions are in BoldUP Pro: the agenda tab opens that one
    items = [home, coaches, map, { href: "/pro/agenda", label: nav.agenda, icon: CalendarDays }, { href: "/pro", label: t.common.brandPro, icon: LayoutDashboard, exact: true }];
  } else if (role === "admin") {
    items = [home, coaches, map, { href: "/admin", label: nav.admin, icon: ShieldCheck }, profile];
  } else if (role) {
    items = [home, coaches, map, agenda, profile];
  } else {
    items = [home, coaches, map, agenda, { href: "/connexion", label: nav.login, icon: UserRound, match: ["/connexion", "/inscription"] }];
  }
  return <TabBar items={items} label={nav.menu} />;
}
