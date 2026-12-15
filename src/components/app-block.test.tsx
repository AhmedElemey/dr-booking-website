import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { hasStoreLink, storeLinks } from "@/lib/store-links";
import { renderWithIntl } from "@/test/render";

import { AppBlock } from "./app-block";

const APP_STORE = "https://apps.apple.com/app/id1234567890";
const PLAY_STORE = "https://play.google.com/store/apps/details?id=com.example.drbooking";

afterEach(() => {
  delete process.env.NEXT_PUBLIC_APP_STORE_URL;
  delete process.env.NEXT_PUBLIC_PLAY_STORE_URL;
  vi.unstubAllEnvs();
});

describe("AppBlock", () => {
  it("renders nothing while no store has a link", () => {
    const { container } = renderWithIntl(<AppBlock links={{ appStore: null, playStore: null }} />);
    expect(container.textContent).toBe("");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByText("App Store")).toBeNull();
  });

  it("shows only the store that has a link, as a real link opening in a new tab", () => {
    renderWithIntl(<AppBlock links={{ appStore: APP_STORE, playStore: null }} />);

    const link = screen.getByRole("link", { name: "App Store" });
    expect(link.getAttribute("href")).toBe(APP_STORE);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.queryByRole("link", { name: "Google Play" })).toBeNull();
  });

  it("shows both stores when both links exist", () => {
    renderWithIntl(<AppBlock links={{ appStore: APP_STORE, playStore: PLAY_STORE }} />);

    expect(screen.getByRole("link", { name: "App Store" }).getAttribute("href")).toBe(APP_STORE);
    expect(screen.getByRole("link", { name: "Google Play" }).getAttribute("href")).toBe(PLAY_STORE);
    expect(screen.getByRole("heading", { name: /^Take .+ with you$/ })).toBeTruthy();
  });

  it("is localized", () => {
    renderWithIntl(<AppBlock links={{ appStore: APP_STORE, playStore: PLAY_STORE }} />, "ar");
    expect(screen.getByRole("link", { name: "App Store" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Google Play" })).toBeTruthy();
  });
});

describe("storeLinks", () => {
  it("reads both links from the build environment", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_STORE_URL", APP_STORE);
    vi.stubEnv("NEXT_PUBLIC_PLAY_STORE_URL", PLAY_STORE);
    expect(storeLinks()).toEqual({ appStore: APP_STORE, playStore: PLAY_STORE });
    expect(hasStoreLink(storeLinks())).toBe(true);
  });

  it("ignores an empty value and anything that is not a safe https URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_STORE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_PLAY_STORE_URL", "javascript:alert(1)");
    expect(storeLinks()).toEqual({ appStore: null, playStore: null });
    expect(hasStoreLink(storeLinks())).toBe(false);
  });
});
