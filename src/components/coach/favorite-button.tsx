"use client";

import { clsx } from "clsx";
import { Heart } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "@/components/ui/toast";
import { toggleFavoriteAction } from "@/lib/actions/favorites";
import { useI18n } from "@/lib/i18n/client";

/** Heart toggle. Asks visitors to sign in first, then saves for real. */
export function FavoriteButton({
  coachId,
  initial,
  signedIn,
  variant = "overlay",
  className,
}: {
  coachId: string;
  initial: boolean;
  signedIn: boolean;
  /** `overlay` sits on a photo, `outline` next to other buttons, `bare` in a list row. */
  variant?: "overlay" | "outline" | "bare";
  className?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [favorite, setFavorite] = useState(initial);
  const [pending, startTransition] = useTransition();

  const onClick = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!signedIn) {
      router.push(`/connexion?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const next = !favorite;
    setFavorite(next);
    startTransition(async () => {
      const result = await toggleFavoriteAction(coachId);
      if (!result.ok) {
        setFavorite(!next);
        toast.error(t.common.errors[result.error]);
        return;
      }
      setFavorite(result.data.favorite);
      toast.success(result.data.favorite ? t.account.favorites.added : t.account.favorites.removed);
    });
  };

  const label = favorite ? t.site.coach.saved : t.site.coach.save;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={favorite}
      aria-label={label}
      title={label}
      data-theme={variant === "overlay" ? "dark" : undefined}
      data-testid="favorite-toggle"
      className={clsx(
        "press inline-flex shrink-0 items-center justify-center rounded-full",
        variant === "overlay" && "h-10 w-10 bg-black/55 text-white ring-1 ring-inset ring-white/20 backdrop-blur hover:bg-black/75",
        variant === "outline" && "h-11 w-11 border border-line2 text-ink hover:border-ink hover:bg-sand",
        variant === "bare" && "h-10 w-10 text-ink2 hover:bg-sand2 hover:text-ink",
        favorite && (variant === "overlay" ? "!text-(--color-volt-text)" : "!text-volt"),
        className,
      )}
    >
      {/* the heart pops each time it changes state */}
      <Heart key={String(favorite)} size={18} aria-hidden className={clsx(favorite && (variant === "overlay" ? "animate-scale-in fill-(--color-volt-edge)" : "animate-scale-in fill-volt"))} />
    </button>
  );
}
