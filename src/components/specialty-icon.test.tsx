import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SpecialtyIcon, hasSpecialtyIcon } from "./specialty-icon";

const DENTAL = "a1000000-0000-0000-0000-000000000001";
const CARDIOLOGY = "a1000000-0000-0000-0000-000000000108";

describe("specialty icon", () => {
  it("draws the icon the specialty id maps to", () => {
    const { container } = render(<SpecialtyIcon id={CARDIOLOGY} />);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(hasSpecialtyIcon(CARDIOLOGY)).toBe(true);
  });

  it("gives a specialty added later the generic icon, with no code change", () => {
    const { container } = render(<SpecialtyIcon id="a1000000-0000-0000-0000-000000009999" />);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(hasSpecialtyIcon("a1000000-0000-0000-0000-000000009999")).toBe(false);
  });

  it("keeps the dental branches on their own icon", () => {
    const { container } = render(<SpecialtyIcon id={DENTAL} />);
    expect(container.querySelector("path")?.getAttribute("d")).toContain("c-1.6 0-3 1.4-3 3.2");
  });
});
