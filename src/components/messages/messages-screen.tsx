import Link from "next/link";
import { ArrowLeft, ArrowUpRight, MessageCircle } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import type { ConversationView } from "@/lib/data/messages";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { mediaUrl } from "@/lib/media";
import { ConversationList } from "./conversation-list";
import { Thread, type ThreadMessage } from "./thread";

/**
 * Inbox + open conversation. Two panes on desktop; on phones the list and the thread
 * are separate screens. Shared by the customer area and the coach area.
 */
export function MessagesScreen({
  basePath,
  conversations,
  active,
  userId,
  t,
  locale,
  emptyText,
  heightClass,
}: {
  basePath: string;
  conversations: ConversationView[];
  active: { conversation: ConversationView; messages: ThreadMessage[] } | null;
  userId: string;
  t: Dictionary;
  locale: Locale;
  emptyText: string;
  heightClass: string;
}) {
  const m = t.account.messages;
  const c = t.common.chat;
  return (
    <div className={`grid gap-6 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:gap-8 ${heightClass}`}>
      <div className={active ? "hidden min-h-0 overflow-y-auto lg:block" : "min-h-0 overflow-y-auto"}>
        {conversations.length ? <p className="eyebrow mb-3 text-faint">{c.conversations(conversations.length)}</p> : null}
        <ConversationList conversations={conversations} basePath={basePath} activeId={active?.conversation.id} t={t} locale={locale} emptyText={emptyText} />
      </div>
      {active ? (
        <section className="flex min-h-0 flex-col overflow-hidden bg-black md:rounded-[24px] md:border md:border-line">
          <header className="flex items-center gap-3 border-b border-line px-3 py-3 md:px-5">
            <Link href={basePath} aria-label={m.back} className="press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-sand focus-visible:!rounded-full lg:hidden">
              <ArrowLeft size={20} aria-hidden />
            </Link>
            <Avatar src={mediaUrl(active.conversation.otherPhotoPath)} name={active.conversation.otherName} size={42} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[17px] font-extrabold tracking-[-0.02em] text-ink" data-testid="thread-with">
                {active.conversation.otherName}
              </p>
            </div>
            {active.conversation.otherSlug ? (
              <Link
                href={`/coach/${active.conversation.otherSlug}`}
                aria-label={m.viewProfile}
                className="press inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line2 text-[13px] font-semibold text-ink transition-colors hover:border-faint hover:bg-sand focus-visible:!rounded-full sm:h-9 sm:w-auto sm:px-3.5"
              >
                <span className="hidden sm:inline">{m.viewProfile}</span>
                <ArrowUpRight size={15} aria-hidden />
              </Link>
            ) : null}
          </header>
          <Thread conversationId={active.conversation.id} userId={userId} initial={active.messages} />
        </section>
      ) : (
        <div className="hidden flex-col items-center justify-center rounded-[24px] border border-line px-8 text-center lg:flex">
          <span className="flex h-14 w-14 items-center justify-center rounded-full border border-line2 bg-sand text-ink">
            <MessageCircle size={22} strokeWidth={1.9} aria-hidden />
          </span>
          <p className="display mt-5 text-[22px] text-ink">{c.pickTitle}</p>
          <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-muted">{conversations.length ? c.pickText : emptyText}</p>
        </div>
      )}
    </div>
  );
}
