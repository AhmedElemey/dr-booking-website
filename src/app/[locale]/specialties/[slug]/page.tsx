import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import { DoctorCard } from "@/components/doctor-card";
import { card, container } from "@/components/ui";
import { getSpecialties, searchDoctors } from "@/lib/api/server";
import { doctorsListJsonLd, seoPagePath, specialtyBySlug } from "@/lib/seo-pages";
import { languageAlternates, localizedUrl, pageMetadata } from "@/lib/seo";

async function loadSpecialty(locale: string, slug: string) {
  const specialties = await getSpecialties(locale);
  const specialty = specialtyBySlug(specialties, slug);
  if (!specialty) notFound();
  return specialty;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/specialties/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const specialty = await loadSpecialty(locale, slug);
  // A specialty with no doctor yet still renders for the person who lands on it, but it is not offered to the index:
  // an empty page in search results costs the site more than it earns.
  const [t, doctors] = await Promise.all([
    getTranslations({ locale, namespace: "Seo" }),
    searchDoctors(locale, { specialtyId: specialty.id, pageSize: 1 }),
  ]);
  return pageMetadata({
    locale,
    path: seoPagePath("specialty", slug),
    title: t("specialtyTitle", { name: specialty.name }),
    description: t("specialtyDescription", { name: specialty.name }),
    noIndex: doctors.totalCount === 0,
  });
}

/**
 * A page per specialty: the doctors who practise it, in every governorate the site serves. A specialty with no doctor
 * yet still renders — an indexed page that says "no doctors here yet" is better than a 404 that drops it from the index.
 */
export default async function SpecialtyPage({ params }: PageProps<"/[locale]/specialties/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const specialty = await loadSpecialty(locale, slug);
  const [doctors, t] = await Promise.all([
    searchDoctors(locale, { specialtyId: specialty.id, pageSize: 24 }),
    getTranslations({ locale, namespace: "Seo" }),
  ]);
  const title = t("specialtyTitle", { name: specialty.name });
  const description = t("specialtyDescription", { name: specialty.name });
  const jsonLd = doctorsListJsonLd({
    name: title,
    description,
    url: localizedUrl(locale, seoPagePath("specialty", slug)),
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
