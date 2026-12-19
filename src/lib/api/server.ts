import { cookies } from "next/headers";

import { ACCESS_COOKIE } from "../auth/session";
import { catalogAuthHeaders } from "../gates";
import { backendFetch } from "./backend";
import { parseResponse } from "./errors";
import { retryTransient } from "./retry";
import type {
  ClinicPage,
  DoctorProfile,
  DoctorSearchParams,
  DoctorSummary,
  InsuranceProvider,
  Paged,
  PlaceGovernorate,
  Promotion,
  Review,
  SlotsResponse,
  Specialty,
} from "./types";

// Public catalog reads for server components. They run on the server, so they
// call the API directly (spec section 4: "public catalog reads may call the API
// directly or render server-side") and are cached briefly.

const CATALOG_REVALIDATE_SECONDS = 60;
// A free instance that has gone to sleep answers 502 for the first seconds and then works. Each
// try gets its own timeout so a hanging socket cannot hold the page open forever: three tries at
// 15 s plus the waits between them keep a waking server inside the page's budget.
const CATALOG_ATTEMPT_TIMEOUT_MS = 15_000;

async function getJson<T>(path: string, locale: string): Promise<T> {
  const headers = {
    Accept: "application/json",
    "Accept-Language": locale,
    ...(await catalogAuthHeaders()),
  };
  return retryTransient(async () => {
    const res = await backendFetch(path, {
      headers,
      next: { revalidate: CATALOG_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(CATALOG_ATTEMPT_TIMEOUT_MS),
    });
    return parseResponse<T>(res);
  });
}

export function buildQuery(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

/**
 * The signed-in patient's own place, for showing their area first (item 13). Null when nobody is signed in or the
 * patient has not set one: the list then stays exactly as it was, alphabetical.
 */
export async function getMyPlace(): Promise<{ governorateId?: string; cityId?: string } | null> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  try {
    const res = await backendFetch("/me", {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      // The patient's own row, not the catalogue: never cached across visitors.
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return null;
    const me = (await res.json()) as { governorateId?: string | null; cityId?: string | null };
    return { governorateId: me.governorateId ?? undefined, cityId: me.cityId ?? undefined };
  } catch {
    // A place is a preference, never a reason to fail the page.
    return null;
  }
}

export function getSpecialties(locale: string) {
  return getJson<Specialty[]>("/specialties", locale);
}

/** The platform's place list: every governorate with its cities and markaz, in both languages. */
export function getPlaces(locale: string) {
  return getJson<PlaceGovernorate[]>("/places", locale);
}

export function getCities(locale: string) {
  return getJson<string[]>("/cities", locale);
}

/** The governorates a patient can search by (Dakahlia, Gharbia, ...). */
export function getRegions(locale: string) {
  return getJson<string[]>("/regions", locale);
}

/** One clinic by its slug: the page the /c short link lands on. */
export function getClinic(locale: string, slug: string) {
  return getJson<ClinicPage>(`/clinics/${encodeURIComponent(slug)}`, locale);
}

export function searchDoctors(locale: string, params: DoctorSearchParams = {}) {
  return getJson<Paged<DoctorSummary>>(`/doctors${buildQuery(params)}`, locale);
}

export function getDoctor(locale: string, idOrSlug: string) {
  return getJson<DoctorProfile>(
    `/doctors/${encodeURIComponent(idOrSlug)}`,
    locale,
  );
}

export function getDoctorSlots(
  locale: string,
  idOrSlug: string,
  from: string,
  to: string,
) {
  return getJson<SlotsResponse>(
    `/doctors/${encodeURIComponent(idOrSlug)}/slots${buildQuery({ from, to })}`,
    locale,
  );
}

/** A clinic's own offers, for its page (promotions feature). The landing page uses the approved list below. */
export function getPromotions(locale: string) {
  return getJson<Promotion[]>("/promotions", locale);
}

/**
 * The offers the console approved for the home screen, in the console's order. A clinic's coupon that is waiting for
 * approval is not here, which is the only difference from the list above.
 */
export function getHomePromotions(locale: string) {
  return getJson<Promotion[]>("/promotions/home", locale);
}

/** Active insurance providers for the doctor filter (insurance feature). */
export function getInsuranceProviders(locale: string) {
  return getJson<InsuranceProvider[]>("/insurance-providers", locale);
}

export function getDoctorReviews(locale: string, idOrSlug: string, page = 1) {
  return getJson<Paged<Review>>(
    `/doctors/${encodeURIComponent(idOrSlug)}/reviews${buildQuery({ page })}`,
    locale,
  );
}
