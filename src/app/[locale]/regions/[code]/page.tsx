import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DoctorCard } from "@/components/doctor-card";
import { card, container } from "@/components/ui";
import { getPlaces, searchDoctors } from "@/lib/api/server";
import { governorateByCode, doctorsListJsonLd, seoPagePath } from "@/lib/seo-pages";
import { localizedUrl, pageMetadata } from "@/lib/seo";

async function loadGovernorate(locale: string, code: string) {
  const places = await getPlaces(locale);
  const governorate = governorateByCode(places, code);
  if (!governorate) notFound();
  return governorate;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/regions/[code]">): Promise<Metadata> {
  const { locale, code } = await params;
  const governorate = await loadGovernorate(locale, code);
  // Same rule as the specialty page: a governorate with no doctor is shown to whoever lands on it, not to the index.
  const [t, doctors] = await Promise.all([
    getTranslations({ locale, namespace: "Seo" }),
    searchDoctors(locale, { region: governorate.nameEn, pageSize: 1 }),
  ]);
  return pageMetadata({
    locale,
    path: seoPagePath("region", code),
    title: t("regionTitle", { name: governorate.name }),
    description: t("regionDescription", { name: governorate.name }),
    noIndex: doctors.totalCount === 0,
  });
}

/**
 * A page per governorate, addressed by its stable code: the doctors who work there. The search filters by the
 * governorate's own name, which is what the doctor list already answers to.
 */
export default async function RegionPage({ params }: PageProps<"/[locale]/regions/[code]">) {
  const { locale, code } = await params;
  setRequestLocale(locale);

  const governorate = await loadGovernorate(locale, code);
  const [doctors, t] = await Promise.all([
    searchDoctors(locale, { region: governorate.nameEn, pageSize: 24 }),
    getTranslations({ locale, namespace: "Seo" }),
  ]);
  const title = t("regionTitle", { name: governorate.name });
  const description = t("regionDescription", { name: governorate.name });
  const jsonLd = doctorsListJsonLd({
    name: title,
    description,
    url: localizedUrl(locale, seoPagePath("region", code)),
    language: locale,
    doctors: doctors.items.map((doctor) => ({
      name: doctor.name,
      url: localizedUrl(locale, `/doctors/${doctor.slug}`),
    })),
  });

  return (
    <main className={`${container} space-y-8 py-10`}>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </header>

      {doctors.items.length === 0 ? (
        <p className={`${card} p-6`}>{t("empty")}</p>
      ) : (
        <div className="grid gap-4">
          {doctors.items.map((doctor) => (
            <DoctorCard key={doctor.id} doctor={doctor} />
          ))}
        </div>
      )}

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
    </main>
  );
}
