// RFC 7807 problem+json handling. Clients key off the stable `code`, never the text.

export const ERROR_CODES = [
  "VALIDATION_FAILED",
  "OTP_INVALID",
  "OTP_EXPIRED",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "SLOT_TAKEN",
  "SLOT_IN_PAST",
  "SLOT_OTHER_DOCTOR",
  "PATIENT_NAME_REQUIRED",
  "SLOT_UNAVAILABLE",
  "SLOT_RESERVED",
  "SLOT_OVERLAP",
  "INVALID_TRANSITION",
  "CANCEL_WINDOW_PASSED",
  "PHONE_IN_USE",
  "BOOKING_LIMIT",
  "RATE_LIMITED",
  "SERVICE_BUSY",
  "INTERNAL_ERROR",
  "FEATURE_DISABLED",
  "CLINIC_CLOSED",
  "COUPON_INVALID",
  "COUPON_EXPIRED",
  "COUPON_NOT_STARTED",
  "COUPON_EXHAUSTED",
  "COUPON_ALREADY_USED",
  // A coupon that only works on a patient's first booking: the site says so under the field (Ahmed, Dec 22, 2026).
  "COUPON_FIRST_BOOKING_ONLY",
  "ALREADY_REVIEWED",
  "NOT_REVIEWABLE",
  "PAYMENT_NOT_ALLOWED",
  "VIDEO_NOT_OPEN",
  "ALREADY_WAITING",
  "PROVIDER_ERROR",
  "ACCOUNT_DELETE_REQUIRES_SUPPORT",
  "ACCOUNT_DELETE_RETRY",
  // A number that is also a clinic account, signed in on the site as a patient: the site cannot delete it
  // (dr-booking-backend#290, CS0). The account is untouched.
  "STAFF_ACCOUNT_IN_PATIENT_SESSION",
  // Asking for a clinic token from a patient session (CS0). The site never asks; kept so the code is known.
  "SESSION_NOT_STAFF",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export type ProblemDetails = {
  type?: string;
  title?: string;
  status?: number;
  code?: string;
  feature?: string;
  /** `COUPON_INVALID` only: why the code was refused. */
  reason?: string;
  detail?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string[]>;
  readonly reason?: string;
  /**
   * The API's own explanation (`detail`), already in the request's language. A refusal the patient
   * is meant to read (a passed cancellation window, a closed feature) is shown word for word.
   */
  readonly detail?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Record<string, string[]>,
    reason?: string,
    detail?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.reason = reason;
    this.detail = detail;
  }
}

/** Code used when the request never reached the API (offline, DNS, refused). */
export const NETWORK_ERROR_CODE = "NETWORK_ERROR";

const STATUS_FALLBACK_CODES: Record<number, ErrorCode> = {
  400: "VALIDATION_FAILED",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  429: "RATE_LIMITED",
};

export function isErrorCode(code: string): code is ErrorCode {
  return (ERROR_CODES as readonly string[]).includes(code);
}

/** Builds an `ApiError` from a non-2xx response, tolerating non-JSON bodies. */
export async function errorFromResponse(res: Response): Promise<ApiError> {
  let problem: ProblemDetails = {};
  try {
    problem = (await res.json()) as ProblemDetails;
  } catch {
    // Non-JSON body (gateway error page, empty body).
  }
  const code =
    problem.code ??
    STATUS_FALLBACK_CODES[res.status] ??
    (res.status >= 500 ? "INTERNAL_ERROR" : "UNKNOWN");
  return new ApiError(
    res.status,
    code,
    problem.detail ?? problem.title ?? `Request failed with status ${res.status}`,
    problem.errors,
    typeof problem.reason === "string" ? problem.reason : undefined,
    typeof problem.detail === "string" && problem.detail.trim() ? problem.detail : undefined,
  );
}

/** Parses a JSON success body, or throws the `ApiError` for a failed response. */
export async function parseResponse<T>(res: Response): Promise<T> {
  if (!res.ok) throw await errorFromResponse(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** The translation key (under `Errors`) for any thrown value. */
export function errorKey(error: unknown): ErrorCode | "NETWORK_ERROR" | "UNKNOWN" {
  if (error instanceof ApiError) {
    return isErrorCode(error.code) ? error.code : "UNKNOWN";
  }
  if (error instanceof TypeError) return "NETWORK_ERROR";
  return "UNKNOWN";
}

/**
 * The API's own text, only where the site has no wording of its own: an unknown code on a 4xx.
 * A known code keeps the site's sentence, the same rule the app follows, and a 5xx never shows the
 * detail because it is a technical .NET message written in English.
 */
export function unknownCodeDetail(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  if (isErrorCode(error.code)) return null;
  if (error.code === "VALIDATION_FAILED" || error.status >= 500) return null;
  const detail = error.detail?.trim();
  return detail ? detail : null;
}

/**
 * The coupon refusals the API names with a `code`. They are separate codes, not one, so the site can
 * say what is actually wrong with the code the patient typed.
 */
export const COUPON_CODES = [
  "COUPON_INVALID",
  "COUPON_EXPIRED",
  "COUPON_NOT_STARTED",
  "COUPON_EXHAUSTED",
  "COUPON_ALREADY_USED",
  "COUPON_FIRST_BOOKING_ONLY",
] as const;

export type CouponCode = (typeof COUPON_CODES)[number];

/** Translation key (under `Coupon.code`) for a coupon refusal the API named with a code. */
export function couponCodeKey(code: string | null | undefined): CouponCode | "Unknown" {
  return (COUPON_CODES as readonly string[]).includes(code ?? "") ? (code as CouponCode) : "Unknown";
}

const COUPON_REASONS = [
  "NotFound",
  "Expired",
  "NotStarted",
  "Exhausted",
  "PerPatientLimit",
  "NotApplicable",
  "NoPrice",
  // A clinic or platform coupon that only works on a patient's first booking (backend #287).
  "FirstBookingOnly",
] as const;

/** Translation key (under `Coupon.reason`) for a refused coupon, from a `reason` or a `COUPON_INVALID` error. */
export function couponReasonKey(source: unknown): (typeof COUPON_REASONS)[number] | "Unknown" {
  const reason = source instanceof ApiError ? source.reason : source;
  return (COUPON_REASONS as readonly unknown[]).includes(reason)
    ? (reason as (typeof COUPON_REASONS)[number])
    : "Unknown";
}
