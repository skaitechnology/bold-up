import { clsx } from "clsx";
import { initials } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

/**
 * A coach's photo, or a designed monogram when there is none (or when the coach hides it).
 * The parent sets the size and aspect ratio; this fills it.
 *
 * Photos are shown in black and white so that volt stays the only colour of the page;
 * pass `color` where the original is wanted.
 */
export function CoachPortrait({
  photoPath,
  name,
  className,
  eager,
  color,
}: {
  photoPath: string | null | undefined;
  name: string;
  className?: string;
  eager?: boolean;
  color?: boolean;
}) {
  const src = mediaUrl(photoPath);
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className={clsx("h-full w-full object-cover", !color && "grayscale contrast-[1.06]", className)}
      />
    );
  }
  return (
    <div
      aria-label={name}
      role="img"
      className={clsx("relative flex h-full w-full items-center justify-center overflow-hidden bg-sand2", className)}
      style={{ containerType: "inline-size" }}
    >
      <span className="wordmark text-[clamp(22px,34cqw,132px)] text-ink/85">{initials(name)}</span>
      <span aria-hidden className="absolute bottom-0 left-0 h-[3px] w-1/3 bg-volt" />
    </div>
  );
}
