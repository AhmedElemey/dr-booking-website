import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { AccountNav } from "@/components/account-nav";
import { BookingUnavailable } from "@/components/booking-unavailable";
import { FavoritesView } from "@/components/favorites-view";
import { container } from "@/components/ui";
import { getFeatures } from "@/lib/features";
import { bookingAccess } from "@/lib/gates";
import { pageMetadata } from "@/lib/seo";

// Feature switches can change; keep the static page fresh.
export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/favorites">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Favorites" });
  return pageMetadata({
    locale,
    path: "/account/favorites",
    title: t("metaTitle"),
    description: t("metaTitle"),
    noIndex: true,
  });
}

export default async function AccountFavoritesPage({
  params,
}: PageProps<"/[locale]/account/favorites">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Favorites" });

  if ((await bookingAccess()) !== "open") return <BookingUnavailable />;
  const features = await getFeatures();
  // No notFound on the deployment default: favourites is a per-clinic switch, and the list endpoint answers with the
  // doctors whose own clinic allows it. A patient with a favourite at one clinic still has a page while the default is
  // off, and a patient with none sees the empty state (B17).

  return (
    <main className={`${container} py-10`}>
      <h1 className="mb-6 text-3xl font-bold">{t("title")}</h1>
      <AccountNav features={features} />
      <FavoritesView />
    </main>
  );
}
