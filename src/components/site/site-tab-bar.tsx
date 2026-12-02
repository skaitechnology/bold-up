"use client";

import { CalendarDays, Map as MapIcon, Search, UserRound } from "lucide-react";
import type { UserRole } from "@/lib/auth/session";
import { useI18n } from "@/lib/i18n/client";
import { SoonItem } from "./soon-item";
import { TabBar, type TabItem } from "./tab-bar";

/**
 * Phone navigation of BoldUP: Carte · Agenda · Loupe · ? Bientôt · Mon profil. The magnifier
 * is the main action: raised, round, volt. The home page is one tap away through the logo.
 */
export function SiteTabBar({ role }: { role: UserRole | null; unreadMessages?: number }) {
  const { t } = useI18n();
  const nav = t.search.nav;
  const items: (TabItem | "soon")[] = [
    { href: "/carte", label: nav.map, icon: MapIcon },
    // a coach's sessions are in BoldUP Pro
    { href: role === "coach" ? "/pro/agenda" : "/reservations", label: t.common.nav.agenda, icon: CalendarDays },
    { href: "/recherche", label: nav.search, icon: Search, featured: true },
    "soon",
    { href: role ? "/compte" : "/connexion", label: nav.profile, icon: UserRound, match: ["/compte", "/favoris", "/connexion", "/inscription"] },
  ];
  return <TabBar items={items} soon={<SoonItem variant="tab" />} label={t.common.nav.menu} />;
}
