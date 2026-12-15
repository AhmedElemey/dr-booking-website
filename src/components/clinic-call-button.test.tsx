import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "@/test/render";

import { ClinicCallButton } from "./clinic-call-button";

// QA P-13: in the Arabic page the "+" of the number landed at the end of the run ("20225781234+") because the number
// was laid out with the surrounding right-to-left text.
describe("ClinicCallButton", () => {
  it("shows the number in its display form, isolated, and keeps the raw number in the link", () => {
    renderWithIntl(<ClinicCallButton phone="+20225781234" />);

    const link = screen.getByRole("link", { name: /2 2578 1234/ });
    expect(link.getAttribute("href")).toBe("tel:+20225781234");
    const number = link.querySelector("bdi");
    expect(number?.getAttribute("dir")).toBe("ltr");
    // Formatted for reading, and wrapped in isolates so the "+" stays at the start of the run.
    expect(number?.textContent).toBe("\u2066+20 2 2578 1234\u2069");
  });
});
