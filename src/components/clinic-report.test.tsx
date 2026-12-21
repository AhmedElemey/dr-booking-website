import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "@/test/render";

import { ClinicReport } from "./clinic-report";

// The report link is the patient's own way to say something about a clinic. It is one small link under the clinic's
// details, and the only answer it ever gives is that the report arrived: no outcome is promised.
describe("ClinicReport", () => {
  it("stays a single link until it is opened, then asks for one reason from the list", () => {
    renderWithIntl(<ClinicReport slug="smile-care" />);

    const link = screen.getByRole("button", { name: "Report this clinic" });
    expect(screen.queryByRole("radio")).toBeNull();

    fireEvent.click(link);

    // Every reason in the list is offered, and "something else" is one of them.
    expect(screen.getAllByRole("radio")).toHaveLength(8);
    expect(screen.getByLabelText(/Something else/)).toBeTruthy();
    expect(screen.getByLabelText(/Bad treatment from the desk or the staff/)).toBeTruthy();
  });

  it("refuses to send without a reason, and needs the patient's words for «Something else»", () => {
    renderWithIntl(<ClinicReport slug="smile-care" />);
    fireEvent.click(screen.getByRole("button", { name: "Report this clinic" }));

    fireEvent.click(screen.getByRole("button", { name: "Send the report" }));
    expect(screen.getByRole("alert").textContent).toBe("Pick a reason first.");

    fireEvent.click(screen.getByLabelText(/Something else/));
    fireEvent.click(screen.getByRole("button", { name: "Send the report" }));
    expect(screen.getByRole("alert").textContent).toBe(
      "Write what happened when you pick «Something else».",
    );
  });
});
