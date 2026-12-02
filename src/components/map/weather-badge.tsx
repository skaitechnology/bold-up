"use client";

import { clsx } from "clsx";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sparkles, Sun, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import type { LatLng } from "@/lib/geo";
import { useI18n } from "@/lib/i18n/client";
import type { Weather, WeatherKind } from "@/lib/weather";

const ICONS: Record<WeatherKind, [day: LucideIcon, night: LucideIcon]> = {
  clear: [Sun, Moon],
  partly: [CloudSun, CloudMoon],
  cloudy: [Cloud, Cloud],
  fog: [CloudFog, CloudFog],
  drizzle: [CloudDrizzle, CloudDrizzle],
  rain: [CloudRain, CloudRain],
  snow: [CloudSnow, CloudSnow],
  storm: [CloudLightning, CloudLightning],
};

export type TownWeather = { town: string; weather: Weather };

/** Real weather for a town, or null while it loads and whenever it is unavailable. Refreshed every 15 minutes. */
export function useTownWeather(place: (LatLng & { name: string }) | null): TownWeather | null {
  const [answer, setAnswer] = useState<{ key: string; town: string; weather: Weather | null } | null>(null);
  const name = place?.name ?? "";
  // two decimals (about 1 km) are all that is ever sent
  const query = place ? `lat=${place.lat.toFixed(2)}&lng=${place.lng.toFixed(2)}` : "";
  const key = `${name}|${query}`;
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`/api/weather?${query}`, { signal: controller.signal });
        const body = response.ok ? ((await response.json()) as { weather: Weather | null }) : { weather: null };
        setAnswer({ key, town: name, weather: body.weather });
      } catch {
        if (!controller.signal.aborted) setAnswer({ key, town: name, weather: null });
      }
    };
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 900_000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [query, key, name]);
  return answer && answer.key === key && answer.weather ? { town: answer.town, weather: answer.weather } : null;
}

/** Temperature, sky and town, with the switch of the visual effects and the credit the licence asks for. */
export function WeatherBadge({ current, effects, className }: { current: TownWeather; effects: { on: boolean; toggle: () => void } | null; className?: string }) {
  const { t } = useI18n();
  const w = t.map.weather;
  const { town, weather } = current;
  const Icon = ICONS[weather.kind][weather.isDay ? 0 : 1];
  const sky = w.kinds[weather.kind];
  return (
    <div key={town} className={clsx("bu-float animate-fade flex items-center gap-2.5 rounded-[20px] py-2 pl-3 pr-2", className)} data-testid="map-weather" data-kind={weather.kind}>
      <div className="flex min-w-0 items-center gap-2.5" role="group" aria-label={w.label(town, w.degrees(weather.tempC), sky)}>
        <Icon size={22} strokeWidth={1.9} aria-hidden className="shrink-0 text-ink" />
        <div className="min-w-0">
          <p className="flex items-baseline gap-1.5 whitespace-nowrap leading-none">
            <span className="stat text-[17px] text-ink">{w.degrees(weather.tempC)}</span>
            <span className="text-[12px] font-medium text-ink2">{sky}</span>
          </p>
          <p className="mt-1 max-w-[104px] truncate md:max-w-[150px] text-[11px] leading-none text-muted">{town}</p>
          <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" title={w.source} aria-label={w.source} className="mt-1 block text-[9.5px] leading-none text-faint underline-offset-2 hover:text-ink hover:underline">
            Open-Meteo · CC BY 4.0
          </a>
        </div>
      </div>
      {effects ? (
        <button
          type="button"
          onClick={effects.toggle}
          aria-pressed={effects.on}
          aria-label={effects.on ? w.effectsOff : w.effectsOn}
          title={effects.on ? w.effectsOff : w.effectsOn}
          className={clsx("press relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full after:absolute after:-inset-1", effects.on ? "bg-sand2 text-ink" : "text-faint hover:text-ink")}
          data-testid="map-effects-toggle"
        >
          <Sparkles size={16} aria-hidden />
          {effects.on ? null : <span aria-hidden className="absolute h-[2px] w-5 -rotate-45 rounded-full bg-current" />}
        </button>
      ) : null}
    </div>
  );
}
