import type { ReactNode } from "react";
import { PageFade } from "@/components/ui/page-fade";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

/**
 * Sign-in and sign-up: the form on the left, one strong black-and-white image on the right
 * (desktop only), on which each screen writes its own promise through `AuthSide`.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-night lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:bg-none">
      <div className="flex min-w-0 flex-col px-6 pb-10 pt-5 md:px-12 md:pt-8">
        <header className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </header>
        <main id="contenu" className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-10 md:py-14">
          <PageFade>{children}</PageFade>
        </main>
      </div>

      <aside data-theme="dark" className="relative hidden overflow-hidden border-l border-line lg:block">
        <img src="/demo/gym.jpg" alt="" className="absolute inset-0 h-full w-full object-cover brightness-[0.5] contrast-[1.1] grayscale" />
        {/* a black veil rising from the bottom keeps the headline readable on any part of the photo */}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/10" />
        <div id="auth-side" className="absolute inset-x-0 bottom-0 p-12 xl:p-16" />
      </aside>
    </div>
  );
}
