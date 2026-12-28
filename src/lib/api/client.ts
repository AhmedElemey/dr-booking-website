import type { Features } from "../clinic-config";

import { parseResponse } from "./errors";
import type {
  Appointment,
  ClinicSignupInput,
  AppointmentMode,
  CouponCheck,
  FamilyMember,
  FamilyMemberInput,
  FavoriteDoctor,
  MyRecords,
  OtpVerifyResult,
  Paged,
  PayStart,
  Payment,
  PlaceGovernorate,
  Review,
  SlotsResponse,
  User,
  VideoAccess,
  WaitingEntry,
} from "./types";

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * `GET /me/records` is specified as "entries with visibleToPatient=true + own medical
 * info"; accept `entries` or `records` for the list and keep only visible entries.
 */
export function normalizeRecords(raw: unknown): MyRecords {
  const source = isObject(raw) ? raw : {};
  const list = Array.isArray(source.entries)
    ? source.entries
    : Array.isArray(source.records)
      ? source.records
      : [];
  const entries = list.filter(
    (e): e is MyRecords["entries"][number] =>
      isObject(e) &&
      typeof e.id === "string" &&
      typeof e.title === "string" &&
      e.visibleToPatient !== false,
  );
  return {
    medicalInfo: isObject(source.medicalInfo) ? (source.medicalInfo as MyRecords["medicalInfo"]) : null,
    entries,
  };
}

/** Everything a patient can send when booking; feature-only fields are omitted when their feature is off. */
export type BookingInput = {
  slotId: string;
  serviceId?: string;
  patientNote?: string;
  familyMemberId?: string;
  mode?: AppointmentMode;
  insurance?: { providerId: string; memberNumber: string };
  couponCode?: string;
  /** «عرفتنا منين» (F10): one of the backend's fixed codes, and only sent while the clinic's switch is on. */
  referralSource?: string;
};

// Browser-side API client. Every call goes to this site's own `/api/*` route
// handlers (never to the API host), which attach the httpOnly-cookie token.

export type Fetcher = typeof fetch;

/**
 * A database timeout answers `503 SERVICE_BUSY` with `Retry-After` (#276). A read comes back by itself, because a
 * patient refreshing a list gains nothing from doing it by hand; a write never retries, because a timeout can hide a
 * commit that did land, so the patient is told the service is busy and decides for himself.
 */
const BUSY_READ_ATTEMPTS = 3;
const BUSY_MAX_WAIT_MS = 15_000;
const BUSY_DEFAULT_WAIT_MS = 1_000;

/**
 * How long this answer asks a read to wait before it comes back, or null when it is not a `SERVICE_BUSY` refusal or
 * asks for longer than the site will hold the page (`Retry-After` above the cap: give up rather than stall).
 */
async function busyWaitMs(res: Response): Promise<number | null> {
  if (res.status !== 503) return null;
  let code: unknown;
  try {
    code = ((await res.clone().json()) as { code?: unknown }).code;
  } catch {
    return null;
  }
  if (code !== "SERVICE_BUSY") return null;
  const header = res.headers.get("Retry-After")?.trim();
  if (!header) return BUSY_DEFAULT_WAIT_MS;
  const seconds = /^\d+$/.test(header) ? Number(header) : NaN;
  if (!Number.isFinite(seconds)) return BUSY_DEFAULT_WAIT_MS;
  const wait = seconds * 1000;
  return wait <= BUSY_MAX_WAIT_MS ? wait : null;
}

export function createApiClient(locale: string, fetcher: Fetcher = fetch) {
  async function call<T>(
    path: string,
    init: { method?: string; body?: unknown } = {},
  ): Promise<T> {
    const method = init.method ?? "GET";
    for (let attempt = 1; ; attempt += 1) {
      const res = await fetcher(`/api${path}`, {
        method,
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Accept-Language": locale,
          ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
      if (method === "GET" && attempt < BUSY_READ_ATTEMPTS) {
        const wait = await busyWaitMs(res);
        if (wait !== null) {
          await new Promise((resolve) => setTimeout(resolve, wait));
          continue;
        }
      }
      return parseResponse<T>(res);
    }
  }

  return {
    // The backend answers 204 with no body, except on a host running with the dev-only reveal on, where it returns the
    // code in `devOtp` so a test phone can read it.
    requestOtp: async (phone: string) => {
      const body = await call<{ devOtp?: string } | undefined>("/auth/otp/request", {
        method: "POST",
        body: { phone },
      });
      return body?.devOtp ?? null;
    },
    // The proxy adds the patient-session field before it forwards this (lib/auth/auth-proxy.ts): the
    // website signs a patient in, never a clinic user, even when the number also has a clinic.
    verifyOtp: (phone: string, code: string) =>
      call<OtpVerifyResult>("/auth/otp/verify", {
        method: "POST",
        body: { phone, code },
      }),
    logout: () => call<{ ok: true }>("/auth/logout", { method: "POST", body: {} }),

    /**
     * The public clinic-signup request. The API answers 202 `{ received: true }` whatever the phone's
     * history, so the page can only ever say the request arrived.
     */
    signupClinic: (input: ClinicSignupInput) =>
      call<{ received: true }>("/clinic-signups", { method: "POST", body: input }),

    getMe: () => call<User>("/me"),
    /** The deployment-wide switches that control public website features. */
    getFeatures: () => call<{ features?: Partial<Features> }>("/features"),
    // Deletes the signed-in patient's account (204). A 409 ACCOUNT_DELETE_REQUIRES_SUPPORT means the
    // account holds something self-service cannot move (a medical record, a payment, a visit in
    // progress); ACCOUNT_DELETE_RETRY means the data changed under us and the same call can be retried.
    deleteAccount: () => call<void>("/me", { method: "DELETE" }),
    updateMe: (patch: {
      fullName?: string;
      preferredLanguage?: "ar" | "en";
      whatsAppOptIn?: boolean;
      marketingOptIn?: boolean;
      governorateId?: string;
      cityId?: string;
      clearPlace?: boolean;
    }) =>
      call<User>("/me", { method: "PUT", body: patch }),

    /** The switches as one clinic has them; the deployment-wide answer cannot show a clinic's own override. */
    getClinicSwitches: (clinicId: string) =>
      call<{ features?: Partial<Features> }>(`/features?clinicId=${encodeURIComponent(clinicId)}`),

    /** The platform's place list: the governorates and the cities inside them. */
    getPlaces: () => call<PlaceGovernorate[]>("/places"),

    getSlots: (doctor: string, from: string, to: string) =>
      call<SlotsResponse>(
        `/doctors/${encodeURIComponent(doctor)}/slots?from=${from}&to=${to}`,
      ),

    bookAppointment: (input: BookingInput) =>
      call<Appointment>("/appointments", { method: "POST", body: input }),
    getAppointment: (id: string) => call<Appointment>(`/appointments/${id}`),
    listAppointments: (scope: "upcoming" | "past", page = 1, pageSize = 50) =>
      call<Paged<Appointment>>(
        `/appointments?scope=${scope}&page=${page}&pageSize=${pageSize}`,
      ),
    cancelAppointment: (id: string, reason?: string) =>
      call<Appointment>(`/appointments/${id}/cancel`, {
        method: "POST",
        body: reason ? { reason } : {},
      }),
    rescheduleAppointment: (id: string, slotId: string) =>
      call<Appointment>(`/appointments/${id}/reschedule`, {
        method: "POST",
        body: { slotId },
      }),

    // Family accounts
    listFamily: () => call<FamilyMember[]>("/me/family"),
    addFamilyMember: (input: FamilyMemberInput) =>
      call<FamilyMember>("/me/family", { method: "POST", body: input }),
    updateFamilyMember: (id: string, input: FamilyMemberInput) =>
      call<FamilyMember>(`/me/family/${id}`, { method: "PUT", body: input }),
    deleteFamilyMember: (id: string) => call<void>(`/me/family/${id}`, { method: "DELETE" }),

    // Waiting list
    joinWaitingList: (input: {
      doctorId: string;
      date: string;
      serviceId?: string;
      familyMemberId?: string;
    }) => call<WaitingEntry>("/waiting-list", { method: "POST", body: input }),
    listWaitingList: () => call<WaitingEntry[]>("/waiting-list"),
    leaveWaitingList: (id: string) => call<void>(`/waiting-list/${id}`, { method: "DELETE" }),

    // Online payments
    startPayment: (appointmentId: string, returnUrl: string) =>
      call<PayStart>(`/appointments/${appointmentId}/pay`, {
        method: "POST",
        body: { returnUrl },
      }),
    getPayment: (id: string) => call<Payment>(`/payments/${encodeURIComponent(id)}`),

    // Promotions
    validateCoupon: (input: { code: string; doctorId: string; serviceId?: string }) =>
      call<CouponCheck>("/coupons/validate", { method: "POST", body: input }),

    // Reviews
    reviewAppointment: (id: string, input: { rating: number; comment?: string }) =>
      call<unknown>(`/appointments/${id}/review`, { method: "POST", body: input }),
    // A patient's report about a clinic: one reason from the list, plus their own words when they pick "other". The
    // clinic is never told, so the answer is only that the report arrived.
    reportClinic: (clinic: string, input: { reason: string; details?: string }) =>
      call<{ received: boolean }>(`/clinics/${encodeURIComponent(clinic)}/reports`, {
        method: "POST",
        body: input,
      }),
    getDoctorReviews: (doctor: string, page = 1) =>
      call<Paged<Review>>(`/doctors/${encodeURIComponent(doctor)}/reviews?page=${page}`),

    // Favourite doctors (F9). Saving twice answers the row already saved, and removing one that is gone is still fine,
    // so the screen can call these without checking first.
    listFavorites: () => call<FavoriteDoctor[]>("/me/favorites"),
    addFavorite: (doctorId: string) =>
      call<FavoriteDoctor>(`/me/favorites/${encodeURIComponent(doctorId)}`, { method: "POST", body: {} }),
    removeFavorite: (doctorId: string) =>
      call<void>(`/me/favorites/${encodeURIComponent(doctorId)}`, { method: "DELETE" }),

    // Video consultation
    getVideoAccess: (id: string) => call<VideoAccess>(`/appointments/${id}/video`),

    // Patient records
    getMyRecords: async (familyMemberId?: string) =>
      normalizeRecords(
        await call<unknown>(
          `/me/records${familyMemberId ? `?familyMemberId=${encodeURIComponent(familyMemberId)}` : ""}`,
        ),
      ),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
