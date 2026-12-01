import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, CloudSunRain, Cloudy, Sun, type LucideIcon } from "lucide-react";
import type { WeatherKind } from "@/lib/demo/activity";

const ICONS: Record<WeatherKind, LucideIcon> = {
  sun: Sun,
  partly: CloudSun,
  cloud: Cloud,
  overcast: Cloudy,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  showers: CloudSunRain,
  snow: CloudSnow,
  storm: CloudLightning,
};

/** Line icon for a sky. The weather shown in the app is demonstration data (see `src/lib/demo/activity.ts`). */
export function WeatherIcon({ kind, size = 18, className }: { kind: WeatherKind; size?: number; className?: string }) {
  const Icon = ICONS[kind];
  return <Icon size={size} strokeWidth={1.9} className={className} aria-hidden />;
}
