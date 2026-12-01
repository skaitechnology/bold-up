"use client";

import { useEffect, useRef, useState } from "react";
import type { LatLng } from "@/lib/geo";
import type { CoachCard, EventCard, VenueCard } from "@/lib/search";
import { HomeMap } from "./home-map";

/**
 * The live map as a window on the home page: real pins at real positions, but nothing to
 * operate here. It is a picture of what `/carte` holds; the block around it is the link.
 * The map (a heavy WebGL canvas) is only mounted when the section comes near the screen.
 */
export function HomeMapTeaser({ center, coaches, venues, events }: { center: LatLng; coaches: CoachCard[]; venues: VenueCard[]; events: EventCard[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || near) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [near]);

  return (
    // the zoom buttons are hidden: this map cannot be operated, so it must not look as if it could
    // (the attribution stays, as the map data's licence requires)
    <div ref={ref} aria-hidden inert className="pointer-events-none absolute inset-x-0 bottom-[150px] top-[150px] md:bottom-0 md:top-0 [&_.maplibregl-ctrl-top-left]:hidden [&_.maplibregl-ctrl-top-right]:hidden">
      {near ? <HomeMap center={center} coaches={coaches} venues={venues} events={events} zoom={12.6} /> : <div className="skeleton h-full w-full !rounded-none" />}
    </div>
  );
}
