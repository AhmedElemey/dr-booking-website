import { describe, expect, it } from "vitest";

import { placeLine } from "./clinic-place";

// QA P-12: the clinic page read "١٢ ميدان التحرير، وسط البلد، القاهرة · القاهرة" because the city is in the address
// already and was appended again.
describe("placeLine", () => {
  it("does not repeat a city the address already ends with", () => {
    expect(placeLine("12 Tahrir Square, Downtown, Cairo", "Cairo", "Cairo")).toBe(
      "12 Tahrir Square, Downtown, Cairo",
    );
    expect(placeLine("١٢ ميدان التحرير، وسط البلد، القاهرة", "القاهرة", "القاهرة")).toBe(
      "١٢ ميدان التحرير، وسط البلد، القاهرة",
    );
  });

  it("adds the governorate when it is not the city itself", () => {
    expect(placeLine("12 Tahrir Square, Cairo", "Cairo", "Giza")).toBe(
      "12 Tahrir Square, Cairo · Giza",
    );
  });

  it("adds the city and governorate when the address does not name them", () => {
    expect(placeLine("5 El Gomhoria Street", "Mansoura", "Dakahlia")).toBe(
      "5 El Gomhoria Street · Mansoura · Dakahlia",
    );
  });

  it("shows the place alone when there is no address", () => {
    expect(placeLine("  ", "Mansoura", "Dakahlia")).toBe("Mansoura · Dakahlia");
    expect(placeLine("", "Cairo", "Cairo")).toBe("Cairo");
  });
});
