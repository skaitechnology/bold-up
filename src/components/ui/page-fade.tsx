"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The page fades in each time the address changes. Opacity only, on purpose: a transform
 * here would re-anchor fixed bars and sheets to this wrapper while the animation runs.
 * Keyed on the path, so a refresh of the same page (a save, a language change) does not
 * replay it or rebuild anything.
 */
export function PageFade({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="animate-fade">
      {children}
    </div>
  );
}
