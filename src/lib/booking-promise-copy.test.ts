import { describe, expect, it } from "vitest";

import ar from "../../messages/ar.json";
import en from "../../messages/en.json";

/**
 * The web build sends nothing when a clinic confirms a booking, so the copy must not promise a
 * message. It says the clinic will confirm and points at «مواعيدي» on the website or the app,
 * which is where the status actually shows.
 */
const PROMISE = /let you know|we will notify|you get a message|سنخبرك|تصلك رسالة|نرسل لك/i;
const WHERE = /My appointments|مواعيدي/;

describe("the booking copy promises only what the website does", () => {
  it.each([
    ["en", en],
    ["ar", ar],
  ])("%s: the pending success text points at the appointments list", (locale, messages) => {
    const text = (messages.Booking as unknown as Record<string, string>).successPendingText;
    expect(text).toMatch(WHERE);
    expect(text).toMatch(/app|التطبيق/);
    expect(text).not.toMatch(PROMISE);
  });

  it.each([
    ["en", en],
    ["ar", ar],
  ])("%s: the home page promise matches it", (locale, messages) => {
    const text = (messages.Home as unknown as Record<string, string>).benefit1Text;
    expect(text).toMatch(WHERE);
    expect(text).not.toMatch(PROMISE);
  });
});
