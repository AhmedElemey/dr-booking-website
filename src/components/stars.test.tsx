import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl } from "@/test/render";

import { RatingBadge } from "./stars";

describe("RatingBadge", () => {
  it("keeps the Arabic-Indic average left-to-right so 5.0 does not read as 0.5", () => {
    renderWithIntl(<RatingBadge rating={{ average: 5, count: 1 }} />, "ar");

    const average = screen.getByText("٥٫٠");
    expect(average.getAttribute("dir")).toBe("ltr");
  });

  it("shows the average and the review count in English", () => {
    renderWithIntl(<RatingBadge rating={{ average: 4.5, count: 12 }} />);

    expect(screen.getByText("4.5").getAttribute("dir")).toBe("ltr");
    expect(screen.getByText("(12)")).toBeTruthy();
  });
});
