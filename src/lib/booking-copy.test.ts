import { describe, expect, it } from "vitest";

import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { bookingCopy } from "./booking-copy";

const text = (messages: unknown, namespace: "Home" | "Booking", key: string) =>
  (messages as Record<string, Record<string, string>>)[namespace][key];

/**
 * Wording that promises the clinic will answer a request. Only the manualReview copy may say it: with the
 * switch off the booking is confirmed at once, so nothing may tell the patient a request is on its way.
 */
const REQUEST = /request reaches the clinic|يصل (طلب )?حجزك/;

describe("the booking copy follows the clinic's manualReview switch", () => {
  it("an instant booking confirms, a reviewed one is a request", () => {
    expect(bookingCopy({ manualReview: false })).toEqual({
      step3: "step3TextInstant",
      benefit1: "benefit1TextInstant",
      confirm: "confirm",
    });
    expect(bookingCopy({ manualReview: true })).toEqual({
      step3: "step3Text",
      benefit1: "benefit1Text",
      confirm: "sendRequest",
    });
  });

  it.each([
    ["en", en],
    ["ar", ar],
  ])("%s: the instant copy never promises a request", (locale, messages) => {
    const copy = bookingCopy({ manualReview: false });
    expect(text(messages, "Home", copy.step3)).not.toMatch(REQUEST);
    expect(text(messages, "Home", copy.benefit1)).not.toMatch(REQUEST);
    expect(text(messages, "Booking", copy.confirm)).toMatch(/confirm|تأكيد/i);
  });

  it.each([
    ["en", en],
    ["ar", ar],
  ])("%s: the reviewed copy keeps the request wording", (locale, messages) => {
    const copy = bookingCopy({ manualReview: true });
    expect(text(messages, "Home", copy.step3)).toMatch(REQUEST);
    expect(text(messages, "Home", copy.benefit1)).toMatch(REQUEST);
    expect(text(messages, "Booking", copy.confirm)).toMatch(/request|طلب/i);
  });

  it("the two button labels are not the same words", () => {
    expect(text(en, "Booking", "confirm")).not.toBe(text(en, "Booking", "sendRequest"));
    expect(text(ar, "Booking", "confirm")).not.toBe(text(ar, "Booking", "sendRequest"));
  });
});
