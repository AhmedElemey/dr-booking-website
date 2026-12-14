import { describe, expect, it } from "vitest";

import { uuidParam } from "./search-params";

describe("uuidParam", () => {
  it("keeps a real id", () => {
    expect(uuidParam("a1000000-0000-0000-0000-000000000002")).toBe("a1000000-0000-0000-0000-000000000002");
    expect(uuidParam("  A1000000-0000-0000-0000-000000000002  ")).toBe("A1000000-0000-0000-0000-000000000002");
  });

  it("drops anything the API would reject, so a bad link cannot 500 the page", () => {
    for (const value of ["not-a-uuid", "abc", "", "   ", "a1000000-0000-0000-0000", "'; drop table--", undefined]) {
      expect(uuidParam(value)).toBeUndefined();
    }
  });
});
