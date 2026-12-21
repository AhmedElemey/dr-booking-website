import type { Features } from "./clinic-config";

/**
 * The words on the button that books. With manualReview off a booking is confirmed at once, so the button confirms
 * it; with it on the booking is a request the clinic answers.
 *
 * Only the booking page asks this: it knows the clinic it books at. The home page belongs to the deployment, where
 * clinics differ, so its copy has to be true whether or not the clinic reviews bookings.
 */
export function bookingButtonKey(features: Partial<Features>) {
  return features.manualReview ? "sendRequest" : "confirm";
}
