"use client";

import { LocateFixed, LoaderCircle, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { GeoResult } from "@/app/api/geo/route";
import { toast } from "@/components/ui/toast";
import { findCommune } from "@/lib/geo";
import { useI18n } from "@/lib/i18n/client";
import { buildSearchUrl, type SearchPlace } from "@/lib/search-params";
import { searchKey } from "@/lib/text-search";

/** A town typed in full is a place; anything else is keywords. Unknown towns are asked to the national address base. */
async function asPlace(text: string): Promise<SearchPlace | null> {
  const known = findCommune(text);
  if (known) return { name: known.name, lat: known.lat, lng: known.lng };
  try {
    const response = await fetch(`/api/geo?q=${encodeURIComponent(text)}`, { signal: AbortSignal.timeout(1500) });
    const { results } = (await response.json()) as { results: GeoResult[] };
    const town = results.find((result) => searchKey(result.name) === searchKey(text) || result.postcode === text);
    return town ? { name: town.name, lat: town.lat, lng: town.lng } : null;
  } catch {
    return null;
  }
}

/** The home page's one field: a town, a coach or a sport, and the magnifier. */
export function HomeSearchBar() {
  const { t } = useI18n();
  const h = t.search.home;
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"search" | "locate" | null>(null);

  const submit = async () => {
    const query = text.trim();
    if (!query) return router.push("/recherche");
    setBusy("search");
    const place = await asPlace(query);
    router.push(place ? buildSearchUrl({ place, kind: "coaches" }) : buildSearchUrl({ q: query }));
  };
  const locate = () => {
    setBusy("locate");
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => router.push(buildSearchUrl({ kind: "coaches", place: { name: t.site.search.aroundMe, lat: coords.latitude, lng: coords.longitude, isMe: true } })),
      () => {
        setBusy(null);
        toast.error(t.site.search.locationDenied);
      },
      { timeout: 8000 },
    );
  };

  return (
    <div className="w-full max-w-[620px]">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="flex h-[68px] items-center rounded-full border border-line2 bg-paper/90 pl-6 pr-2 backdrop-blur-md transition-colors duration-200 focus-within:border-volt"
      >
        <input type="search" enterKeyHint="search" autoComplete="off" maxLength={80} value={text} onChange={(event) => setText(event.target.value)} aria-label={h.placeholder} placeholder={h.placeholder} data-testid="home-search-input" className="h-full min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none [&::-webkit-search-cancel-button]:hidden" />
        <button type="submit" aria-label={t.search.submit} data-testid="home-search" className="press flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-volt text-black transition-transform duration-300 ease-spring hover:scale-105 focus-visible:!rounded-full">
          {busy === "search" ? <LoaderCircle size={22} className="animate-spin" aria-hidden /> : <Search size={23} strokeWidth={2.3} aria-hidden />}
        </button>
      </form>
      <button type="button" onClick={locate} className="press mt-3 inline-flex h-11 items-center gap-2 px-2 text-[14px] font-semibold text-ink2 hover:text-ink" data-testid="home-locate">
        {busy === "locate" ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <LocateFixed size={16} aria-hidden />}
        {h.locate}
      </button>
    </div>
  );
}
