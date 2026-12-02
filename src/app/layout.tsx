import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";
import { Splash, SPLASH_SCRIPT } from "@/components/brand/splash";
import { Toaster } from "@/components/ui/toast";
import { siteUrl } from "@/lib/env";
import { I18nProvider } from "@/lib/i18n/client";
import { getI18n } from "@/lib/i18n/server";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getI18n();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t.site.home.metaTitle, template: "%s · BoldUP" },
    description: t.site.home.metaDescription,
    applicationName: "BoldUP",
    openGraph: {
      type: "website",
      siteName: "BoldUP",
      locale: locale === "fr" ? "fr_FR" : "en_GB",
      title: t.site.home.metaTitle,
      description: t.site.home.metaDescription,
    },
    twitter: { card: "summary_large_image" },
  };
}

const readTheme = async () => parseTheme((await cookies()).get(THEME_COOKIE)?.value);

export async function generateViewport(): Promise<Viewport> {
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: (await readTheme()) === "light" ? "#ffffff" : "#000000",
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [{ locale }, theme] = await Promise.all([getI18n(), readTheme()]);
  return (
    <html lang={locale} data-theme={theme} suppressHydrationWarning>
      <body className="font-sans">
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} />
        <Splash />
        <I18nProvider locale={locale}>
          {children}
          <Toaster />
        </I18nProvider>
      </body>
    </html>
  );
}
