import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";

import { areasWithDoctors } from "@/lib/seo-links";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { directionFor, routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/api/config";
import { brandName, brandTagline, clinicConfig, logoPublicPath } from "@/lib/clinic-config";
import { brandCss } from "@/lib/colors";
import { getFeatures } from "@/lib/features";

import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  const name = brandName(locale);
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${name} | ${brandTagline(locale)}`, template: `%s | ${name}` },
    description: t("description"),
    applicationName: name,
    ...(process.env.HOSTED_TEST === "1" ? { robots: { index: false, follow: false, noarchive: true } } : {}),
    icons: { icon: logoPublicPath() },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const features = await getFeatures();
  // Proxy redirects /en/... already; this covers any request that slips past it.
  if (locale === "en" && !features.englishLanguage) redirect("/ar");
  const areas = features.website && features.guestBrowsing ? await areasWithDoctors(locale) : [];

  return (
    <html lang={locale} dir={directionFor(locale)} className="h-full antialiased">
      <head>
        <style
          dangerouslySetInnerHTML={{
            __html: brandCss(clinicConfig.colors.primary, clinicConfig.colors.accent),
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          {process.env.HOSTED_TEST === "1" && (
            <aside role="note" className="border-b border-amber-300 bg-amber-100 px-4 py-3 text-center font-semibold text-amber-950">
              {locale === "ar"
                ? "نسخة اختبار ببيانات وهمية. لا تدخل بيانات مرضى حقيقية. الدفع والرسائل الفعلية متوقفان."
                : "Test system with synthetic data. Do not enter real patient details. Real payments and messages are disabled."}
            </aside>
          )}
          <SiteHeader features={features} />
          <div className="flex flex-1 flex-col">{children}</div>
          <SiteFooter features={features} areas={areas} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
