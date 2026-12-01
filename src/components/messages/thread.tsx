"use client";

import { clsx } from "clsx";
import { ArrowUp, CheckCheck, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "@/components/ui/toast";
import { markConversationReadAction, sendMessageAction } from "@/lib/actions/messages";
import { addDaysToKey, formatDayLong, formatTime, parisDateKey } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { createClient } from "@/lib/supabase/client";

export type ThreadMessage = { id: number; sender_id: string; body: string; created_at: string; read_at?: string | null };

/** Messages sent by the same person less than five minutes apart read as one block. */
const GROUP_GAP_MS = 5 * 60 * 1000;
const MAX_INPUT_HEIGHT = 128;

/**
 * A conversation between one coach and one customer.
 * Messages are stored in the database; new ones arrive through Supabase Realtime, with a
 * periodic refresh as a safety net. Nothing is generated or answered automatically.
 *
 * Typing is never interrupted: the field empties the moment a message leaves (it is shown
 * right away as « Envoi… »), stays usable while it travels, and gets the text back if the
 * send fails.
 */
export function Thread({ conversationId, userId, initial }: { conversationId: string; userId: string; initial: ThreadMessage[] }) {
  const { t, locale } = useI18n();
  const m = t.account.messages;
  const c = t.common.chat;
  const router = useRouter();
  const [extra, setExtra] = useState<ThreadMessage[]>([]);
  const [pending, setPending] = useState<{ key: number; body: string }[]>([]);
  const [text, setText] = useState("");
  const [, startSend] = useTransition();
  const [today] = useState(() => parisDateKey(new Date()));
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const messages = useMemo(() => {
    const byId = new Map<number, ThreadMessage>();
    // the server copy comes last so that it wins: it is the one that knows what was read
    for (const message of [...extra, ...initial]) byId.set(message.id, message);
    return [...byId.values()].sort((a, b) => a.id - b.id);
  }, [initial, extra]);
  const arrived = useMemo(() => new Set(extra.map((message) => message.id)), [extra]);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages.length, pending.length]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`conversation:${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const message = payload.new as ThreadMessage;
          setExtra((current) => [...current, message]);
          if (message.sender_id !== userId) void markConversationReadAction(conversationId);
        },
      )
      .subscribe();
    // opening the thread marked it as read: a first refresh clears the unread dot of the header right away
    const first = setTimeout(() => router.refresh(), 900);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 12000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [conversationId, userId, router]);

  const fitInput = (node: HTMLTextAreaElement | null) => {
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, MAX_INPUT_HEIGHT)}px`;
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    const key = Date.now();
    setText("");
    setPending((current) => [...current, { key, body }]);
    if (inputRef.current) inputRef.current.style.height = "";
    inputRef.current?.focus();
    startSend(async () => {
      const result = await sendMessageAction(conversationId, body);
      setPending((current) => current.filter((item) => item.key !== key));
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        // nothing typed is ever lost: the text comes back, before whatever was written since
        setText((current) => (current ? `${body}\n${current}` : body));
        return;
      }
      setExtra((current) => [...current, { id: result.data.id, sender_id: userId, body, created_at: result.data.created_at, read_at: null }]);
    });
  };

  const dayLabel = (key: string, at: string) => (key === today ? c.today : key === addDaysToKey(today, -1) ? c.yesterday : formatDayLong(at, locale));
  const gap = (a: ThreadMessage, b: ThreadMessage) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  const lastMineId = [...messages].reverse().find((message) => message.sender_id === userId)?.id;
  const rows = messages.map((message, index) => {
    const previous = messages[index - 1];
    const next = messages[index + 1];
    const day = parisDateKey(message.created_at);
    const showDay = !previous || parisDateKey(previous.created_at) !== day;
    const joinsPrevious = Boolean(previous) && !showDay && previous!.sender_id === message.sender_id && gap(previous!, message) < GROUP_GAP_MS;
    const joinsNext = Boolean(next) && next!.sender_id === message.sender_id && parisDateKey(next!.created_at) === day && gap(message, next!) < GROUP_GAP_MS;
    return { message, day, showDay, first: !joinsPrevious, last: !joinsNext };
  });
  const bubble = "max-w-[84%] whitespace-pre-wrap break-words rounded-[20px] px-4 py-2.5 text-[15px] leading-relaxed md:max-w-[66%]";
  const mineBubble = "bg-volt-soft text-ink ring-1 ring-inset ring-volt-line";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 md:px-6" data-testid="thread">
        <p className="mb-2 flex items-center justify-center gap-1.5 text-[11.5px] text-faint">
          <Lock size={11} aria-hidden />
          {m.privacy}
        </p>
        {messages.length === 0 && pending.length === 0 ? <p className="py-12 text-center text-[14.5px] text-muted">{m.start}</p> : null}
        <ul>
          {rows.map(({ message, day, showDay, first, last }) => {
            const mine = message.sender_id === userId;
            return (
              <li key={message.id} className={first ? "mt-3.5" : "mt-1"}>
                {showDay ? (
                  <p className="mb-4 mt-6 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                    <span className="h-px flex-1 bg-line" />
                    <span>{dayLabel(day, message.created_at)}</span>
                    <span className="h-px flex-1 bg-line" />
                  </p>
                ) : null}
                <div className={clsx("flex flex-col", mine ? "items-end" : "items-start")}>
                  <div
                    className={clsx(
                      bubble,
                      mine ? mineBubble : "bg-sand2 text-ink",
                      // the corner on the speaker's side tightens inside a block, and points at them on its last message
                      mine ? [!first && "rounded-tr-[8px]", last ? "rounded-br-[6px]" : "rounded-br-[8px]"] : [!first && "rounded-tl-[8px]", last ? "rounded-bl-[6px]" : "rounded-bl-[8px]"],
                      arrived.has(message.id) && "animate-pop",
                    )}
                    data-testid={mine ? "message-mine" : "message-theirs"}
                  >
                    {message.body}
                  </div>
                  {last ? (
                    <p className="mt-1 flex items-center gap-1.5 px-1 text-[11px] tabular text-faint">
                      <time dateTime={message.created_at}>{formatTime(message.created_at, locale)}</time>
                      {mine && message.id === lastMineId ? (
                        message.read_at ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-volt" data-testid="message-seen">
                            <CheckCheck size={13} aria-hidden />
                            {c.seen}
                          </span>
                        ) : (
                          <span>· {c.sent}</span>
                        )
                      ) : null}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
          {pending.map((item) => (
            <li key={item.key} className="mt-1.5 flex flex-col items-end" data-testid="message-pending">
              <div className={clsx(bubble, mineBubble, "animate-pop rounded-br-[6px] opacity-60")}>{item.body}</div>
              <p className="mt-1 px-1 text-[11px] text-faint">{c.sending}</p>
            </li>
          ))}
        </ul>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        className="border-t border-line bg-black px-3 pb-3 pt-3 md:px-5"
      >
        <div className="flex items-end gap-2">
          <label className="sr-only" htmlFor="message-input">
            {m.placeholder}
          </label>
          <textarea
            ref={inputRef}
            id="message-input"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              fitInput(event.target);
            }}
            onKeyDown={(event) => {
              // a keyboard sends with Enter; on a touch screen Enter stays a line break and the button sends
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
              if (window.matchMedia("(pointer: coarse)").matches) return;
              event.preventDefault();
              send();
            }}
            rows={1}
            maxLength={2000}
            enterKeyHint="enter"
            placeholder={m.placeholder}
            className="max-h-32 min-h-12 flex-1 resize-none !rounded-[24px] border border-line2 bg-sand px-4 py-3 text-[16px] leading-snug text-ink !outline-none transition-colors placeholder:text-faint focus:border-volt md:text-[15px]"
            data-testid="message-input"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            aria-label={m.send}
            className="press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-volt text-black transition-colors focus-visible:!rounded-full disabled:bg-sand2 disabled:text-faint"
            data-testid="message-send"
          >
            <ArrowUp size={20} strokeWidth={2.4} aria-hidden />
          </button>
        </div>
        <p className="mt-2 hidden px-1 text-[11.5px] text-faint md:block">{c.newLineHint}</p>
      </form>
    </div>
  );
}
