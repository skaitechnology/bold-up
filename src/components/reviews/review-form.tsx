"use client";

import { clsx } from "clsx";
import { ImagePlus, LoaderCircle, Plus, ShieldCheck, Star, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { saveReviewAction } from "@/lib/actions/reviews";
import { useI18n } from "@/lib/i18n/client";
import { mediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import { addTopic, cleanBody, REVIEW_BODY_MAX, REVIEW_PHOTO_TYPES, REVIEW_PHOTOS_MAX, REVIEW_TOPICS, STAR_VALUES, type MyReview } from "./model";
import { cleanPhoto } from "./photo";

/** A photo of the form: already stored (`path`), or chosen and cleaned but not sent yet (`blob`). */
type Photo = { key: string; url: string; path?: string; blob?: Blob };

/** Write or edit a review: stars, a comment with tap-to-add ideas, up to four photos. */
export function ReviewForm({ venueId, userId, mine, open, onClose }: { venueId: string; userId: string; mine: MyReview | null; open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const f = t.reviews.form;
  return (
    <Sheet open={open} onClose={onClose} title={mine ? f.titleEdit : f.titleNew} closeLabel={t.common.actions.close} size="lg">
      {/* mounted with the sheet's content, so each opening starts from the saved review */}
      <Fields venueId={venueId} userId={userId} mine={mine} onDone={onClose} />
    </Sheet>
  );
}

function Fields({ venueId, userId, mine, onDone }: { venueId: string; userId: string; mine: MyReview | null; onDone: () => void }) {
  const { t } = useI18n();
  const f = t.reviews.form;
  const router = useRouter();
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [hovered, setHovered] = useState(0);
  const [body, setBody] = useState(mine?.body ?? "");
  const [photos, setPhotos] = useState<Photo[]>(() => (mine?.photos ?? []).map((path) => ({ key: path, path, url: mediaUrl(path, "review-media") ?? "" })));
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const previews = useRef<string[]>([]);
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const shown = hovered || rating;
  const topics = REVIEW_TOPICS.map((key) => f.topicList[key]);

  const onFiles = async (files: FileList | null) => {
    const chosen = [...(files ?? [])];
    if (fileRef.current) fileRef.current.value = "";
    if (!chosen.length) return;
    const room = REVIEW_PHOTOS_MAX - photos.length;
    if (chosen.length > room) toast.error(f.tooManyPhotos);
    setPreparing(true);
    for (const file of chosen.slice(0, room)) {
      try {
        const blob = await cleanPhoto(file);
        const url = URL.createObjectURL(blob);
        previews.current.push(url);
        setPhotos((list) => [...list, { key: url, url, blob }]);
      } catch {
        toast.error(f.photoInvalid);
      }
    }
    setPreparing(false);
  };

  const submit = async () => {
    if (!rating) {
      setMissing(true);
      return;
    }
    setSaving(true);
    const storage = createClient().storage.from("review-media");
    const sent: string[] = [];
    try {
      const paths: string[] = [];
      for (const photo of photos) {
        if (photo.path) {
          paths.push(photo.path);
          continue;
        }
        const path = `${userId}/${crypto.randomUUID()}.jpg`;
        const { error } = await storage.upload(path, photo.blob!, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (error) throw new Error("upload_failed");
        sent.push(path);
        paths.push(path);
      }
      const result = await saveReviewAction({ venueId, rating, body: cleanBody(body, topics), photos: paths });
      if (!result.ok) {
        if (sent.length) await storage.remove(sent);
        toast.error(t.common.errors[result.error]);
        return;
      }
      toast.success(mine ? f.updated : f.saved);
      onDone();
      router.refresh();
    } catch {
      if (sent.length) await storage.remove(sent).catch(() => undefined);
      toast.error(t.common.errors.upload_failed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="space-y-7 pt-2"
      data-testid="review-form"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <fieldset>
        <legend className="text-[13px] font-semibold text-ink2">{f.rating}</legend>
        <div className="mt-2 flex -translate-x-1.5" onMouseLeave={() => setHovered(0)}>
          {STAR_VALUES.map((value) => (
            <label key={value} className="press relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-volt" onMouseEnter={() => setHovered(value)} data-testid={`review-star-${value}`}>
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => {
                  setRating(value);
                  setHovered(0);
                  setMissing(false);
                }}
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label={t.reviews.stars(value)}
              />
              <Star size={34} strokeWidth={1.6} aria-hidden className={clsx("pointer-events-none transition-[scale] duration-200 ease-spring", value <= shown ? "scale-105 fill-volt text-volt-edge" : "fill-sand2 text-line2")} />
            </label>
          ))}
        </div>
        {missing ? (
          <p role="alert" className="mt-1 text-[12.5px] font-medium text-danger">
            {f.ratingRequired}
          </p>
        ) : null}
      </fieldset>

      <div>
        <label htmlFor="review-body" className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-semibold text-ink2">{f.body}</span>
          <span className="tabular text-[12px] text-faint">
            {body.length} / {REVIEW_BODY_MAX}
          </span>
        </label>
        <Textarea id="review-body" ref={bodyRef} value={body} onChange={(event) => setBody(event.target.value)} rows={5} maxLength={REVIEW_BODY_MAX} placeholder={f.bodyPlaceholder} className="mt-2" data-testid="review-body" />
        <p className="mt-3 text-[12.5px] text-muted">{f.topics}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {REVIEW_TOPICS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                const next = addTopic(body, f.topicList[key]);
                setBody(next);
                requestAnimationFrame(() => {
                  bodyRef.current?.focus();
                  bodyRef.current?.setSelectionRange(next.length, next.length);
                });
              }}
              className="press inline-flex h-10 items-center gap-1.5 rounded-full border border-line2 px-3.5 text-[13px] font-medium text-ink2 hover:border-faint hover:bg-sand focus-visible:!rounded-full"
              data-testid="review-topic"
            >
              <Plus size={14} aria-hidden />
              {f.topicList[key]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-[13px] font-semibold text-ink2">
          {f.photos} <span className="tabular font-normal text-faint">{photos.length} / {REVIEW_PHOTOS_MAX}</span>
        </p>
        <ul className="mt-2.5 grid grid-cols-4 gap-2.5">
          {photos.map((photo, index) => (
            <li key={photo.key} className="relative aspect-square overflow-hidden rounded-2xl bg-sand2" data-testid="review-photo">
              <img src={photo.url} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                aria-label={f.removePhoto(index + 1)}
                onClick={() => setPhotos((list) => list.filter((item) => item.key !== photo.key))}
                className="press absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white focus-visible:!rounded-full"
              >
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
          {photos.length < REVIEW_PHOTOS_MAX ? (
            <li className="aspect-square">
              <label className="press flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line2 px-1 text-center text-[11px] font-medium leading-tight text-muted hover:border-faint hover:text-ink has-[:focus-visible]:border-volt">
                {preparing ? <LoaderCircle size={20} className="animate-spin" aria-hidden /> : <ImagePlus size={20} aria-hidden />}
                {f.addPhoto}
                <input ref={fileRef} type="file" accept={REVIEW_PHOTO_TYPES.join(",")} multiple className="sr-only" disabled={preparing || saving} onChange={(event) => void onFiles(event.target.files)} data-testid="review-photo-input" />
              </label>
            </li>
          ) : null}
        </ul>
        <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-snug text-muted">
          <ShieldCheck size={15} aria-hidden className="mt-px shrink-0 text-volt" />
          {f.photosHint}
        </p>
      </div>

      <div className="border-t border-line pt-5">
        <p className="text-[12.5px] leading-snug text-muted">{f.publicNote}</p>
        <Button type="submit" size="lg" block loading={saving} disabled={preparing} className="mt-4" data-testid="review-submit">
          {mine ? f.update : f.submit}
        </Button>
      </div>
    </form>
  );
}
