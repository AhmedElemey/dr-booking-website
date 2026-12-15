import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { contactEmail } from "@/lib/clinic-config";
import { renderWithIntl } from "@/test/render";

import { ContactEmailRow } from "./contact-email-row";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ContactEmailRow", () => {
  it("shows the address as a mailto link when there is one", () => {
    renderWithIntl(
      <dl>
        <ContactEmailRow email="support@example.com" />
      </dl>,
    );

    expect(screen.getByText("Email")).toBeTruthy();
    const link = screen.getByRole("link", { name: "support@example.com" });
    expect(link.getAttribute("href")).toBe("mailto:support@example.com");
  });

  it("renders nothing at all when no address is configured", () => {
    const { container } = renderWithIntl(
      <dl>
        <ContactEmailRow email={null} />
      </dl>,
    );

    expect(container.textContent).toBe("");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByText("Email")).toBeNull();
  });
});

describe("contactEmail", () => {
  it("comes from the build environment", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", " care@clinic.example ");
    expect(contactEmail()).toBe("care@clinic.example");
  });

  it("is null when the build sets nothing, so no made-up address is printed", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "");
    expect(contactEmail()).toBeNull();
  });
});
