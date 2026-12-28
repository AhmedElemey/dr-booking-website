import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { ClinicSignupForm } from "@/components/clinic-signup-form";
import { container } from "@/components/ui";
import { getPlaces, getSpecialties } from "@/lib/api/server";
import { doctorSignupEnabled } from "@/lib/doctor-signup";
import { getFeatures } from "@/lib/features";
import { orFallback } from "@/lib/safe";
import { pageMetadata } from "@/lib/seo";

// The switch and the catalog can change; keep the page fresh.
export const revalidate = 60;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/register-clinic">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Signup" });
  return pageMetadata({
    locale,
    path: "/register-clinic",
    title: t("metaTitle"),
    description: t("metaDescription"),
  });
}

/**
 * «سجّل عيادتك» — the doctor's own screen (dr-booking-backend#290, CS3). It exists only while the
 * `clinicSignup` switch is on, and it is separate from the patient sign-in: sending a request creates
 * nothing and signs nobody in.
 */
export default async function RegisterClinicPage({
  params,
}: PageProps<"/[locale]/register-clinic">) {
  const { locale } = await params;
  setRequestLocale(locale);

  const features = await getFeatures();
  if (!doctorSignupEnabled(features)) notFound();

  const t = await getTranslations({ locale, namespace: "Signup" });
  const [specialties, places] = await Promise.all([
    orFallback(getSpecialties(locale), []),
    orFallback(getPlaces(locale), []),
  ]);

  return (
    <main className={`${container} max-w-2xl py-10`}>
      <h1 className="mb-2 text-3xl font-bold">{t("title")}</h1>
      <p className="mb-8 text-muted">{t("intro")}</p>
      <ClinicSignupForm specialties={specialties} places={places} />
    </main>
  );
}
