import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "@/test/render";

import { ClinicCallButton } from "./clinic-call-button";

// QA P-13: in the Arabic page the "+" of the number landed at the end of the run ("20225781234+") because the number
// was laid out with the surrounding right-to-left text.
describe("ClinicCallButton", () => {
  it("keeps the phone number left-to-right inside the label", () => {
    renderWithIntl(<ClinicCallButton phone="+20225781234" />);

    const link = screen.getByRole("link", { name: /20225781234/ });
    expect(link.getAttribute("href")).toBe("tel:+20225781234");
    const number = link.querySelector("bdi");
    expect(number?.getAttribute("dir")).toBe("ltr");
    expect(number?.textContent).toBe("+20225781234");
  });
});
