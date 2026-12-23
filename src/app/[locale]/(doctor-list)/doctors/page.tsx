import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BookingUnavailable } from "@/components/booking-unavailable";
import { CityField } from "@/components/city-field";
import { DoctorCard } from "@/components/doctor-card";
import { FavoritesProvider } from "@/components/favorites";
import { btnPrimary, btnSecondary, card, container, inputClass, labelClass } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import {
  getCities,
  getClinic,
  getInsuranceProviders,
  getMyPlace,
  getPlaces,
  getRegions,
  getSpecialties,
  searchDoctors,
} from "@/lib/api/server";
import { getFeatures, pricesVisible } from "@/lib/features";
import { signedIn } from "@/lib/gates";
import { catalogAccess, redirectToLogin } from "@/lib/gates";
import { formatNumber } from "@/lib/datetime";
import { placeLabels } from "@/lib/places";
import { regionLabel } from "@/lib/regions";
import { orFallback } from "@/lib/safe";
import { pageMetadata } from "@/lib/seo";
import { uuidParam } from "@/lib/search-params";

const PAGE_SIZE = 10;

type Filters = {
  q?: string;
  /** The governorate (Dakahlia, Gharbia, ...): what a region link carries. */
  region?: string;
  city?: string;
  specialtyId?: string;
  insuranceProviderId?: string;
  /** One clinic by its slug: a clinic page or a printed link scopes the list to that clinic. */
  clinic?: string;
  page: number;
};

function readFilters(raw: { [key: string]: string | string[] | undefined }): Filters {
  const one = (key: string) => {
    const value = raw[key];
    const text = Array.isArray(value) ? value[0] : value;
    return text?.trim() || undefined;
  };
  // An id the API cannot parse makes it answer 400 and used to turn the page into a 500; a hand-edited or
  // truncated link is dropped instead, the same way an unknown ?clinic= slug is.
  const id = (key: string) => uuidParam(one(key));
  const page = Number(one("page"));
  return {
    q: one("q"),
    region: one("region"),
    city: one("city"),
    specialtyId: id("specialtyId"),
    insuranceProviderId: id("insuranceProviderId"),
    clinic: one("clinic"),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function hrefFor(filters: Filters, page: number) {
  const search = new URLSearchParams();
  if (filters.q) search.set("q", filters.q);
  if (filters.region) search.set("region", filters.region);
  if (filters.city) search.set("city", filters.city);
  if (filters.specialtyId) search.set("specialtyId", filters.specialtyId);
  if (filters.insuranceProviderId) search.set("insuranceProviderId", filters.insuranceProviderId);
  if (filters.clinic) search.set("clinic", filters.clinic);
  if (page > 1) search.set("page", String(page));
  const query = search.toString();
  return query ? `/doctors?${query}` : "/doctors";
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/doctors">): Promise<Metadata> {
  const { locale } = await params;
  const filters = readFilters(await searchParams);
  const t = await getTranslations({ locale, namespace: "Doctors" });

  if ((await catalogAccess()) !== "open") {
    const gate = await getTranslations({ locale, namespace: "Gate" });
    return pageMetadata({
      locale,
      path: "/doctors",
      title: gate("metaTitle"),
      description: gate("metaTitle"),
      noIndex: true,
    });
  }

  let title = t("metaTitle");
  if (filters.specialtyId) {
    const specialties = await orFallback(getSpecialties(locale), []);
    const match = specialties.find((s) => s.id === filters.specialtyId);
    if (match) title = t("metaTitleSpecialty", { specialty: match.name });
  }
  // Free-text searches and deep pages are not landing pages; keep them out of the index.
  return pageMetadata({
    locale,
    path: "/doctors",
    title,
    description: t("metaDescription"),
    noIndex: Boolean(filters.q || filters.clinic || filters.page > 1),
  });
}

export default async function DoctorsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/doctors">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Doctors" });
  const filters = readFilters(await searchParams);

  const access = await catalogAccess();
  if (access === "unavailable") return <BookingUnavailable />;
  if (access === "login") redirectToLogin(locale);

  const features = await getFeatures();
  // The heart is per doctor: the switch is his clinic's, so the card follows the payload and not the deployment default.
  // A list can carry doctors from several clinics, some with favourites on and some off.
  const hasAccount = await signedIn();
  const { multiBranch } = features;
  // Prices the clinic shows at all; a doctor who hides his own reads «السعر عند العيادة» (item 15).
  const showPriceAtClinic = pricesVisible(features);
  // Insurance filter and the doctor extras exist only while their feature is on.
  const insuranceProviderId = features.insurance ? filters.insuranceProviderId : undefined;
  // A ?clinic= link scopes the list to one clinic. An unknown slug is dropped, like a stale ?city= link.
  const clinicScope = filters.clinic
    ? await orFallback(getClinic(locale, filters.clinic), null)
    : null;
  // The patient's own area, when they set one: their city and governorate come first, and everyone else stays listed.
  const near = await orFallback(getMyPlace(), null);
  const [specialties, regions, cities, insurers, places, results] = await Promise.all([
    orFallback(getSpecialties(locale), []),
    orFallback(getRegions(locale), []),
    multiBranch ? orFallback(getCities(locale), []) : Promise.resolve([]),
    features.insurance ? orFallback(getInsuranceProviders(locale), []) : Promise.resolve([]),
    orFallback(getPlaces(locale), []),
    searchDoctors(locale, {
      q: filters.q,
      // The region is the platform's own filter, so it always applies; the select only shows
      // when the platform has more than one governorate to choose from.
      region: filters.region,
      // Single-branch clinics have no city filter, so ignore a stale ?city= link.
      city: multiBranch ? filters.city : undefined,
      specialtyId: filters.specialtyId,
      insuranceProviderId,
      nearGovernorateId: near?.governorateId,
      nearCityId: near?.cityId,
      clinic: clinicScope?.slug,
      page: filters.page,
      pageSize: PAGE_SIZE,
    }).catch((error: unknown) => {
      // The session expired while guest browsing is off.
      if (error instanceof ApiError && error.status === 401) redirectToLogin(locale);
      throw error;
    }),
  ]);

  // The names of the governorates and cities, from the platform's list rather than a map beside the code: a town the
  // console adds is filterable and readable here the moment it exists.
  const labels = placeLabels(places, locale);

  const totalPages = Math.max(1, Math.ceil(results.totalCount / results.pageSize));
  const hasFilters = Boolean(
    filters.q ||
      filters.region ||
      (multiBranch && filters.city) ||
      filters.specialtyId ||
      insuranceProviderId ||
      clinicScope,
  );

  return (
    <FavoritesProvider enabled={hasAccount} signedIn={hasAccount}>
    <main className={`${container} py-10`}>
      <h1 className="mb-6 text-3xl font-bold">{t("title")}</h1>

      <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
        <aside>
          <form method="get" className={`${card} space-y-4 lg:sticky lg:top-24`}>
            <h2 className="font-bold">{t("filtersTitle")}</h2>
            {clinicScope ? (
              <input type="hidden" name="clinic" value={clinicScope.slug} />
            ) : null}
            <div>
              <label htmlFor="f-q" className={labelClass}>
                {t("searchLabel")}
              </label>
              <input
                id="f-q"
                name="q"
                type="search"
                defaultValue={filters.q}
                placeholder={t("searchPlaceholder")}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="f-specialty" className={labelClass}>
                {t("specialtyLabel")}
              </label>
              <select
                id="f-specialty"
                name="specialtyId"
                defaultValue={filters.specialtyId ?? ""}
                className={inputClass}
              >
                <option value="">{t("allSpecialties")}</option>
                {specialties.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            {regions.length > 1 ? (
              <div>
                <label htmlFor="f-region" className={labelClass}>
                  {t("regionLabel")}
                </label>
                <select
                  id="f-region"
                  name="region"
                  defaultValue={filters.region ?? ""}
                  className={inputClass}
                >
                  <option value="">{t("allRegions")}</option>
                  {regions.map((region) => (
                    <option key={region} value={region}>
                      {regionLabel(region, locale, labels)}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            {features.insurance && insurers.length > 0 ? (
              <div>
                <label htmlFor="f-insurance" className={labelClass}>
                  {t("insuranceLabel")}
                </label>
                <select
                  id="f-insurance"
                  name="insuranceProviderId"
                  defaultValue={insuranceProviderId ?? ""}
                  className={inputClass}
                >
                  <option value="">{t("allInsurers")}</option>
                  {insurers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <CityField
              enabled={multiBranch}
              id="f-city"
              cities={cities}
              labels={labels}
              value={filters.city}
              locale={locale}
              label={t("cityLabel")}
              allLabel={t("allCities")}
            />
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={btnPrimary}>
                {t("apply")}
              </button>
              {hasFilters ? (
                <Link href="/doctors" className={btnSecondary}>
                  {t("reset")}
                </Link>
              ) : null}
            </div>
          </form>
        </aside>

        <section aria-live="polite" className="space-y-4">
          {clinicScope ? (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full border border-border bg-surface px-3 py-1 font-medium">
                {t("clinicFilter", { clinic: clinicScope.name })}
              </span>
              <Link href="/doctors" className="underline underline-offset-4">
                {t("clearClinic")}
              </Link>
            </p>
          ) : null}
          <p className="text-sm font-medium text-muted">
            {t("resultsCount", {
              count: results.totalCount,
              n: formatNumber(results.totalCount, locale),
            })}
          </p>

          {results.items.length === 0 ? (
            <div className={`${card} space-y-1 text-center`}>
              <p className="text-lg font-bold">{t("noResults")}</p>
              <p className="text-muted">{t("noResultsHint")}</p>
            </div>
          ) : (
            results.items.map((doctor) => (
              <DoctorCard
                key={doctor.id}
                doctor={doctor}
                showPriceAtClinic={showPriceAtClinic}
                favorite={doctor.favoritesEnabled ? { signedIn: hasAccount } : undefined}
              />
            ))
          )}

          {totalPages > 1 ? (
            <nav
              aria-label={t("pagination")}
              className="flex items-center justify-between gap-3 pt-2"
            >
              {results.page > 1 ? (
                <Link href={hrefFor(filters, results.page - 1)} className={btnSecondary}>
                  {t("previous")}
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted">
                {t("pageOf", {
                  page: formatNumber(results.page, locale),
                  total: formatNumber(totalPages, locale),
                })}
              </span>
              {results.page < totalPages ? (
                <Link href={hrefFor(filters, results.page + 1)} className={btnSecondary}>
                  {t("next")}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </section>
      </div>
    </main>
    </FavoritesProvider>
  );
}
