import { describe, expect, it } from "vitest";

import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { bookingButtonKey } from "./booking-copy";

const text = (messages: unknown, namespace: "Home" | "Booking", key: string) =>
  (messages as Record<string, Record<string, string>>)[namespace][key];

/**
 * The home page cannot know a clinic's manualReview switch: it belongs to the deployment and the clinics differ, so
 * its copy must be true either way. It may not say a request reaches the clinic (with the switch off the booking is
 * confirmed at once) and may not say the booking is confirmed right away (with it on the clinic answers later).
 */
const REQUEST = /request reaches the clinic|يصل (طلب )?حجزك/;
const INSTANT = /confirmed right away|يتأكد حجزك فورًا/;

describe("the booking copy", () => {
  it("the button confirms an instant booking and sends a request for a reviewed one", () => {
    expect(bookingButtonKey({ manualReview: false })).toBe("confirm");
    expect(bookingButtonKey({ manualReview: true })).toBe("sendRequest");
    // A missing switch reads as off, which is the configured default.
    expect(bookingButtonKey({})).toBe("confirm");
  });

  it.each([
    ["en", en],
    ["ar", ar],
  ])("%s: the home copy is true whether or not the clinic reviews bookings", (locale, messages) => {
    for (const key of ["step3Text", "benefit1Text"]) {
      const copy = text(messages, "Home", key);
      expect(copy).not.toMatch(REQUEST);
      expect(copy).not.toMatch(INSTANT);
      expect(copy).toMatch(/My appointments|مواعيدي/);
    }
  });

  it("the two button labels are not the same words", () => {
    expect(text(en, "Booking", "confirm")).not.toBe(text(en, "Booking", "sendRequest"));
    expect(text(ar, "Booking", "confirm")).not.toBe(text(ar, "Booking", "sendRequest"));
  });
});
