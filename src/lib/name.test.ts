import { describe, expect, it } from "vitest";

import { nameIsOnlyDigits } from "./name";

describe("nameIsOnlyDigits", () => {
  it.each(["123456", "١٢٣٤٥٦", "۰۱۲۳", "010-1234", "1 2 3", "+20 (100) 000"])(
    "refuses %s: nothing there is a name",
    (value) => {
      expect(nameIsOnlyDigits(value)).toBe(true);
    },
  );

  it.each(["Ahmed", "أحمد", "Ahmed 2nd", "2 Ahmed", "محمد ٢", "A1", "أحمد علي"])(
    "accepts %s: it carries letters",
    (value) => {
      expect(nameIsOnlyDigits(value)).toBe(false);
    },
  );

  it("ignores the spaces around the value", () => {
    expect(nameIsOnlyDigits("  ١٢٣  ")).toBe(true);
    expect(nameIsOnlyDigits("   ")).toBe(false);
  });
});
