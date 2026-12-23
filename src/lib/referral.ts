/**
 * The fixed answers to «عرفتنا منين» at booking (F10). The codes are the backend's own, so what the patient picks is
 * exactly what the report counts; the labels live in `messages/*.json` as `Booking.referral_<code>`.
 */
export const REFERRAL_CODES = [
  "google",
  "facebook",
  "instagram",
  "tiktok",
  "friend",
  "doctor",
  "walk_in",
  "other",
] as const;

export type ReferralCode = (typeof REFERRAL_CODES)[number];
