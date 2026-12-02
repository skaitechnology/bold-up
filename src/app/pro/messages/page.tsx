import type { Metadata } from "next";
import { MessagesScreen } from "@/components/messages/messages-screen";
import { requireActiveCoach } from "@/lib/auth/session";
import { listConversations } from "@/lib/data/messages";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.account.messages.title };
}

export default async function ProMessagesPage() {
  const user = await requireActiveCoach("/pro/messages");
  const [{ t, locale }, conversations] = await Promise.all([getI18n(), listConversations(user.id)]);
  return (
    <div>
      <h1 className="display text-[36px] text-ink md:text-[54px]">{t.account.messages.title}</h1>
      <p className="mb-7 mt-2.5 max-w-xl text-[15px] leading-relaxed text-muted">{t.account.messages.textCoach}</p>
      <MessagesScreen
        basePath="/pro/messages"
        conversations={conversations}
        active={null}
        userId={user.id}
        t={t}
        locale={locale}
        emptyText={t.account.messages.emptyTextCoach}
        heightClass="lg:h-[calc(100dvh-300px)] lg:min-h-[420px]"
      />
    </div>
  );
}
