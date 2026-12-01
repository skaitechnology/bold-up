import {
  Activity,
  BicepsFlexed,
  Bike,
  Brain,
  CircleDot,
  Droplets,
  Dumbbell,
  Feather,
  Flame,
  Flower2,
  Footprints,
  Hand,
  HandFist,
  Headphones,
  HeartPulse,
  Medal,
  Mountain,
  MountainSnow,
  Music2,
  PersonStanding,
  Shapes,
  Shield,
  Sparkles,
  Stethoscope,
  Swords,
  Timer,
  Volleyball,
  Waves,
  Weight,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

/** Icon keys stored in `sports.icon` and used by the discipline families (src/lib/disciplines.ts). */
const ICONS: Record<string, LucideIcon> = {
  dumbbell: Dumbbell,
  activity: Activity,
  footprints: Footprints,
  flower: Flower2,
  "circle-dot": CircleDot,
  flame: Flame,
  waves: Waves,
  zap: Zap,
  "heart-pulse": HeartPulse,
  // Noir / Volt: families and sub-categories
  biceps: BicepsFlexed,
  weight: Weight,
  timer: Timer,
  droplets: Droplets,
  mountain: Mountain,
  "mountain-snow": MountainSnow,
  music: Music2,
  sparkles: Sparkles,
  headphones: Headphones,
  fist: HandFist,
  shield: Shield,
  swords: Swords,
  person: PersonStanding,
  hand: Hand,
  volleyball: Volleyball,
  feather: Feather,
  bike: Bike,
  medal: Medal,
  stethoscope: Stethoscope,
  brain: Brain,
  shapes: Shapes,
};

/**
 * Sports lucide has no pictogram for, drawn on the same grid with the same stroke
 * (24 × 24, 2 px, round caps) so they sit next to the others without standing out.
 */
const DRAWN: Record<string, ReactNode> = {
  boxing: (
    <>
      <path d="M8 20h7a1 1 0 0 0 1-1v-3.1c1.8-1 3-2.9 3-5.1V8a4 4 0 0 0-4-4h-3.5A3.5 3.5 0 0 0 8 7.5V9H6.8A2.8 2.8 0 0 0 4 11.8v.4A2.8 2.8 0 0 0 6.8 15H7v4a1 1 0 0 0 1 1Z" />
      <path d="M7 16.5h9" />
      <path d="M8 9v1.5a2 2 0 0 0 2 2h1.5" />
    </>
  ),
  // the jacket of a judogi: crossed lapels and a belt
  gi: (
    <>
      <path d="M9 3 5 5.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5.5L15 3" />
      <path d="m9 3 3 8 3-8" />
      <path d="M5 14.5h14" />
      <path d="M12 14.5V18" />
    </>
  ),
  racket: (
    <>
      <ellipse cx="14.5" cy="9.5" rx="5.2" ry="6.6" transform="rotate(45 14.5 9.5)" />
      <path d="m10 14-6.5 6.5" />
      <path d="m12 7 5 5" />
    </>
  ),
  "tennis-ball": (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M6 5.3a9 9 0 0 1 0 13.4" />
      <path d="M18 5.3a9 9 0 0 0 0 13.4" />
    </>
  ),
  basketball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v18" />
      <path d="M3 12h18" />
      <path d="M5.6 5.6a9 9 0 0 1 0 12.8" />
      <path d="M18.4 5.6a9 9 0 0 0 0 12.8" />
    </>
  ),
  football: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m12 8.2 3.6 2.6-1.4 4.2H9.8l-1.4-4.2Z" />
      <path d="M12 8.2V3.4" />
      <path d="m15.6 10.8 4.6-1.5" />
      <path d="m14.2 15 2.8 3.9" />
      <path d="M9.8 15 7 18.9" />
      <path d="M8.4 10.8 3.8 9.3" />
    </>
  ),
  rugby: (
    <>
      <ellipse cx="12" cy="12" rx="9.6" ry="5.6" transform="rotate(-45 12 12)" />
      <path d="m9 15 6-6" />
      <path d="m10.2 11.2 2.6 2.6" />
      <path d="m11.2 10.2 2.6 2.6" />
    </>
  ),
  paddle: (
    <>
      <circle cx="10" cy="9.5" r="6.5" />
      <path d="m14.6 14.1 5.4 5.4" />
      <circle cx="19.5" cy="5" r="1.4" />
    </>
  ),
};

/** Icon for a sport or a discipline family, from its `icon` key. An unknown key falls back to the dumbbell. */
export function SportIcon({ icon, size = 20, className }: { icon: string; size?: number; className?: string }) {
  const drawn = DRAWN[icon];
  if (drawn) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden
      >
        {drawn}
      </svg>
    );
  }
  const Icon = ICONS[icon] ?? Dumbbell;
  return <Icon size={size} className={className} aria-hidden />;
}
