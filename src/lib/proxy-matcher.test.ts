import { describe, expect, it } from "vitest";

import { matchedByProxy } from "@/proxy";

// The proxy runs next-intl, which rewrites a path to its locale (`/c/x` → `/ar/c/x`). The printed short links are route
// handlers at the app root, so the proxy must not see them; the pages the links point at must still be handled.
describe("the proxy matcher", () => {
  it("leaves the printed short links alone", () => {
    expect(matchedByProxy("/c/moonlight")).toBe(false);
    expect(matchedByProxy("/d/sara-hassan")).toBe(false);
  });

  it("still handles the pages those links land on", () => {
    expect(matchedByProxy("/clinics/moonlight")).toBe(true);
    expect(matchedByProxy("/doctors/sara-hassan")).toBe(true);
    expect(matchedByProxy("/ar/clinics/moonlight")).toBe(true);
    expect(matchedByProxy("/")).toBe(true);
  });

  it("keeps skipping the API and files with an extension", () => {
    expect(matchedByProxy("/api/v1/clinics/moonlight")).toBe(false);
    expect(matchedByProxy("/logo.svg")).toBe(false);
  });
});
