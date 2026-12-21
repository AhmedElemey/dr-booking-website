import type { Features } from "./clinic-config";

/**
 * The words that match the clinic's manualReview switch. With it off a booking is confirmed at once, so the
 * button confirms it and the hero promises a confirmation; with it on the booking is a request the clinic
 * answers, so the button sends a request and the hero says the request reaches the clinic.
 *
 * The home page belongs to the deployment and reads the deployment's answer; a booking page reads the
 * switches of the clinic it books at. A missing switch reads as off, which is the configured default.
 */
export function bookingCopy(features: Partial<Features>) {
  return features.manualReview
    ? { step3: "step3Text", benefit1: "benefit1Text", confirm: "sendRequest" }
    : { step3: "step3TextInstant", benefit1: "benefit1TextInstant", confirm: "confirm" };
}
