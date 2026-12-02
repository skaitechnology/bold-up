import type { Metadata } from "next";
import { ArrowRight, Heart, Search } from "lucide-react";
import { CoachCard } from "@/components/coach/coach-card";
import { ButtonLink } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/session";
import { getFavoriteCoachIds, listCoachCardsByIds } from "@/lib/data/coaches";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.account.favorites.title, robots: { index: false } };
}

/** The coaches the person saved with the heart: real rows of `favorites`, nothing else. */
export default async function FavoritesPage() {
  const user = await requireUser("/favoris");
  const [{ t, locale }, ids] = await Promise.all([getI18n(), getFavoriteCoachIds(user.id)]);
  const coaches = await listCoachCardsByIds(ids);
  const f = t.account.favorites;
  const a = t.athlete.favorites;

  return (
    <div className="mx-auto max-w-[1320px] px-6 pb-16 pt-8 md:px-8 md:pb-24 md:pt-14">
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="eyebrow text-muted">{a.eyebrow}</p>
          <h1 className="display mt-3 text-[44px] text-ink md:text-[72px]">{f.title}</h1>
          <p className="mt-3 text-[15px] text-muted" data-testid="favorites-count">
            {coaches.length > 0 ? `${a.count(coaches.length)} · ${a.hint}` : f.text}
          </p>
        </div>
        {coaches.length > 0 ? (
          <div className="shrink-0">
            <ButtonLink href="/recherche" variant="secondary" icon={Search}>
              {t.account.bookings.findCoach}
            </ButtonLink>
          </div>
        ) : null}
      </header>

      {coaches.length === 0 ? (
        <div className="mt-10 border-y border-line py-12 md:mt-14 md:py-16" data-testid="favorites-empty">
          <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-sand text-ink2">
            <Heart size={24} />
          </span>
          <h2 className="display mt-6 max-w-[16ch] text-[30px] text-ink md:text-[40px]">{f.empty}</h2>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">{f.emptyText}</p>
          <div className="mt-7">
            <ButtonLink href="/recherche" size="lg" iconRight={ArrowRight}>
              {t.account.bookings.findCoach}
            </ButtonLink>
          </div>
        </div>
      ) : (
        <ul className="stagger mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 md:mt-14 lg:grid-cols-4">
          {coaches.map((coach, index) => (
            <li key={coach.id} className="min-w-0">
              <CoachCard coach={coach} t={t} locale={locale} favorite signedIn eager={index < 2} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
