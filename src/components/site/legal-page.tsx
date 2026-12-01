import { TriangleAlert } from "lucide-react";
import { SiteFooter } from "@/components/site/site-footer";
import { Notice } from "@/components/ui/misc";

export type LegalSection = { title: string; paragraphs?: string[]; items?: string[] };

/**
 * Shared layout of the privacy policy and the terms of use: a large title, then numbered
 * sections separated by hairlines. On desktop the section titles stand in a left column,
 * so the page can be scanned like a table of contents.
 */
export function LegalPage({ title, updated, notice, sections }: { title: string; updated: string; notice: string; sections: LegalSection[] }) {
  return (
    <>
      <article className="mx-auto max-w-[1040px] px-6 py-10 md:px-8 md:py-16">
        <p className="eyebrow text-volt">{updated}</p>
        <h1 className="display mt-4 max-w-[16ch] text-[40px] text-ink md:text-[68px]">{title}</h1>
        <Notice tone="warn" icon={TriangleAlert} className="mt-8 max-w-2xl">
          {notice}
        </Notice>
        <div className="mt-12 border-t border-line">
          {sections.map((section, index) => (
            <section key={section.title} className="grid gap-x-12 gap-y-4 border-b border-line py-9 md:grid-cols-[280px_minmax(0,1fr)] md:py-11">
              <h2 className="flex items-baseline gap-3 font-display text-[20px] font-extrabold leading-snug tracking-[-0.02em] text-ink">
                <span className="stat shrink-0 text-[15px] text-faint">{String(index + 1).padStart(2, "0")}</span>
                {section.title}
              </h2>
              <div className="space-y-4">
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph} className="text-[15.5px] leading-[1.75] text-ink2">
                    {paragraph}
                  </p>
                ))}
                {section.items ? (
                  <ul className="space-y-2.5 text-[15.5px] leading-[1.7] text-ink2">
                    {section.items.map((item) => (
                      <li key={item} className="flex gap-3">
                        <span aria-hidden className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-volt" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      </article>
      <SiteFooter />
    </>
  );
}
