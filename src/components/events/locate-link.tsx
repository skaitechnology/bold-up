"use client";

import { LoaderCircle, LocateFixed } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/client";
import { buildEventsUrl } from "./utils";

/** Events around the person, if they choose to share where they are. Nothing is asked before the tap. */
export function LocateEvents() {
  const { t } = useI18n();
  const e = t.search.events;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      data-testid="events-locate"
      onClick={() => {
        setBusy(true);
        const refuse = () => {
          setBusy(false);
          toast.error(e.denied);
        };
        if (!navigator.geolocation) return refuse();
        navigator.geolocation.getCurrentPosition(({ coords }) => router.push(buildEventsUrl({ sort: "distance", place: { name: t.site.search.aroundMe, lat: coords.latitude, lng: coords.longitude, isMe: true } })), refuse, { timeout: 8000 });
      }}
      className="press inline-flex h-11 items-center gap-2 text-[14px] font-semibold text-ink2 hover:text-ink"
    >
      {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <LocateFixed size={16} aria-hidden />}
      {busy ? e.locating : e.locate}
    </button>
  );
}
