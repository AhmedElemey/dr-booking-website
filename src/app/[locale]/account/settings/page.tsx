import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AccountNav } from "@/components/account-nav";
import { BookingUnavailable } from "@/components/booking-unavailable";
import { SettingsView } from "@/components/settings-view";
import { container } from "@/components/ui";
import { getFeatures } from "@/lib/features";
import { bookingAccess } from "@/lib/gates";
import { pageMetadata } from "@/lib/seo";

// Feature switches can change; keep the static page fresh.
export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/settings">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Settings" });
  return pageMetadata({
    locale,
    path: "/account/settings",
    title: t("metaTitle"),
    description: t("metaTitle"),
    noIndex: true,
  });
}

export default async function AccountSettingsViewPage({
  params,
}: PageProps<"/[locale]/account/settings">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Settings" });

  if ((await bookingAccess()) !== "open") return <BookingUnavailable />;
  // Every patient has an account to see and, if they want, delete: the page no longer
  // depends on a messaging feature being switched on.
  const features = await getFeatures();

  return (
    <main className={`${container} py-10`}>
      <h1 className="mb-6 text-3xl font-bold">{t("title")}</h1>
      <AccountNav features={features} />
      <SettingsView features={features} />
    </main>
  );
}
