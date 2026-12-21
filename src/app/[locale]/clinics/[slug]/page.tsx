import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { ClinicCallButton } from "@/components/clinic-call-button";
import { ClinicReport } from "@/components/clinic-report";
import { DoctorAvatar, DoctorCard } from "@/components/doctor-card";
import { card, container } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { cityLabel } from "@/lib/cities";
import { placeLine } from "@/lib/clinic-place";
import { formatNumber } from "@/lib/datetime";
import { regionLabel } from "@/lib/regions";
import { ApiError } from "@/lib/api/errors";
import { getClinic, searchDoctors } from "@/lib/api/server";
import { getClinicFeatures, pricesVisible } from "@/lib/features";
import { pageMetadata } from "@/lib/seo";

async function loadClinic(locale: string, slug: string) {
  try {
    return await getClinic(locale, slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/clinics/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const clinic = await loadClinic(locale, slug);
  const t = await getTranslations({ locale, namespace: "Clinics" });
  return pageMetadata({
    locale,
    path: `/clinics/${slug}`,
    title: clinic.name,
    description: t("metaDescription", { name: clinic.name, city: clinic.city }),
    image: clinic.coverImageUrl ?? clinic.logoUrl,
  });
}

export default async function ClinicPage({
  params,
}: PageProps<"/[locale]/clinics/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const clinic = await loadClinic(locale, slug);
  const [doctors, t, features] = await Promise.all([
    searchDoctors(locale, { clinic: slug, pageSize: 24 }),
    getTranslations({ locale, namespace: "Clinics" }),
    getClinicFeatures(clinic.id),
  ]);
  // A doctor who hides his own prices reads «السعر عند العيادة» while the clinic still shows prices (item 15).
  const showPriceAtClinic = pricesVisible(features);
  // The address usually ends with the city already, so the place line shows it once (QA P-12).
  const place = placeLine(
    clinic.address,
    cityLabel(clinic.city, locale),
    regionLabel(clinic.region, locale),
  );

  return (
    <main className={`${container} space-y-8 py-10`}>
      <header className="overflow-hidden rounded-2xl border border-border bg-surface">
        {clinic.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- the API serves clinic images from its own upload path
          <img
            src={clinic.coverImageUrl}
            alt={t("coverAlt", { name: clinic.name })}
            className="h-36 w-full object-cover sm:h-52"
          />
        ) : null}
        <div className="flex flex-wrap items-start gap-4 p-5">
          <DoctorAvatar
            name={clinic.name}
            photoUrl={clinic.logoUrl}
            alt={t("logoAlt", { name: clinic.name })}
            size="size-16 sm:size-20"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="text-3xl font-bold">{clinic.name}</h1>
            <p className="text-lg text-neutral-600">{place}</p>
            <div className="flex flex-wrap items-center gap-4">
              <ClinicCallButton phone={clinic.phone} />
              <Link
                className="underline underline-offset-4"
                href={`/doctors?region=${encodeURIComponent(clinic.region)}`}
              >
                {t("searchRegion", {
                  region: regionLabel(clinic.region, locale),
                })}
              </Link>
            </div>
          </div>
        </div>
      </header>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold">
          {/* The count is a number of doctors, so it is printed in the page's own digits: ٣ in Arabic, 3 in English. */}
          {t("doctorsTitle", { count: formatNumber(clinic.doctors, locale) })}
        </h2>
        {doctors.items.length === 0 ? (
          <p className={`${card} text-neutral-600`}>{t("noDoctors")}</p>
        ) : (
          <div className="grid gap-4">
            {doctors.items.map((doctor) => (
              <DoctorCard key={doctor.id} doctor={doctor} showPriceAtClinic={showPriceAtClinic} />
            ))}
          </div>
        )}
      </section>

      {/* A small link under the clinic's own details, away from the booking button. It is there only while the clinic
          takes reports: the API refuses the write when the switch is off, so the page does not offer it. */}
      {clinic.reportsEnabled ? (
        <section className="border-t border-border pt-6">
          <ClinicReport slug={clinic.slug} />
        </section>
      ) : null}
    </main>
  );
}
