import Link from "next/link";
import { clsx } from "clsx";
import { MessageCircle } from "lucide-react";
import { Avatar, EmptyState } from "@/components/ui/misc";
import type { ConversationView } from "@/lib/data/messages";
import { formatDayShort, formatTime, parisDateKey } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { mediaUrl } from "@/lib/media";

/**
 * Inbox: one line per conversation, newest first, separated by hairlines. An unread
 * conversation is white and bold with its count in volt; a read one steps back to grey.
 */
export function ConversationList({
  conversations,
  basePath,
  activeId,
  t,
  locale,
  emptyText,
}: {
  conversations: ConversationView[];
  basePath: string;
  activeId?: string;
  t: Dictionary;
  locale: Locale;
  emptyText: string;
}) {
  if (conversations.length === 0) {
    return <EmptyState icon={MessageCircle} title={t.account.messages.empty} text={emptyText} />;
  }
  const today = parisDateKey(new Date());
  return (
    <ul className="stagger divide-y divide-line border-y border-line">
      {conversations.map((conversation) => {
        const when = conversation.lastMessageAt
          ? parisDateKey(conversation.lastMessageAt) === today
            ? formatTime(conversation.lastMessageAt, locale)
            : formatDayShort(conversation.lastMessageAt, locale)
          : "";
        const active = conversation.id === activeId;
        // the open conversation has just been read: it never shows as unread, even on a count fetched a moment earlier
        const unread = !active && conversation.unread > 0;
        return (
          <li key={conversation.id} className="relative">
            {/* the open conversation is marked by a volt line on its left edge */}
            {active ? <span aria-hidden className="absolute -left-px bottom-3 top-3 w-[3px] rounded-full bg-volt" /> : null}
            <Link
              href={`${basePath}/${conversation.id}`}
              aria-current={active ? "page" : undefined}
              className={clsx("press flex items-center gap-3.5 px-3 py-4 transition-colors focus-visible:!rounded-2xl", active ? "bg-sand" : "hover:bg-paper")}
              data-testid="conversation"
              data-unread={unread ? "true" : undefined}
            >
              <span className="relative shrink-0">
                <Avatar src={mediaUrl(conversation.otherPhotoPath)} name={conversation.otherName} size={50} />
                {unread ? <span aria-hidden className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-volt ring-[3px] ring-black" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className={clsx("truncate text-[15.5px]", unread ? "font-display font-bold text-ink" : "font-medium text-ink2")}>{conversation.otherName}</span>
                  <span className={clsx("tabular shrink-0 text-[12px]", unread ? "font-semibold text-volt" : "text-faint")}>{when}</span>
                </span>
                <span className="mt-1 flex items-center justify-between gap-3">
                  <span className={clsx("truncate text-[13.5px]", unread ? "font-medium text-ink" : "text-muted")}>{conversation.lastMessagePreview ?? t.account.messages.noMessageYet}</span>
                  {unread ? (
                    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-volt px-1.5 text-[11px] font-bold text-black" aria-label={t.account.messages.unread(conversation.unread)}>
                      {conversation.unread > 9 ? "9+" : conversation.unread}
                    </span>
                  ) : null}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
