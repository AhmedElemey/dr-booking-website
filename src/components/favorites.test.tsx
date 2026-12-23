import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithIntl, stubApi } from "@/test/render";

import { FavoritesProvider, FavoriteButton } from "./favorites";

// F9: the heart exists only while the clinic's switch is on, it needs an account, and a signed-out tap goes to sign-in
// instead of pretending to save something.
describe("FavoriteButton", () => {
  it("is not rendered at all when the feature is off", () => {
    renderWithIntl(
      <FavoritesProvider enabled={false} signedIn>
        <FavoriteButton doctorId="d1" signedIn />
      </FavoritesProvider>,
    );

    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("sends a signed-out visitor to sign in", () => {
    renderWithIntl(
      <FavoritesProvider enabled signedIn={false}>
        <FavoriteButton doctorId="d1" signedIn={false} />
      </FavoritesProvider>,
    );

    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toContain("/account/settings");
  });

  it("saves on the first tap and removes on the second", async () => {
    const calls = stubApi({
      "GET /api/me/favorites": () => Response.json([]),
      "POST /api/me/favorites/d1": () =>
        Response.json({
          doctorId: "d1",
          slug: "dr-one",
          name: "Dr One",
          photoUrl: null,
          specialtyName: "Dentistry",
          clinicSlug: "clinic",
          clinicName: "Clinic",
          consultationFeeEgp: null,
          savedAt: "2026-12-22T20:00:00Z",
        }),
      "DELETE /api/me/favorites/d1": () => new Response(null, { status: 204 }),
    });

    renderWithIntl(
      <FavoritesProvider enabled signedIn>
        <FavoriteButton doctorId="d1" signedIn />
      </FavoritesProvider>,
    );

    const heart = screen.getByRole("button");
    expect(heart.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(heart);
    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/me/favorites/d1")).toBe(true));
    expect(heart.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(heart);
    await waitFor(() => expect(calls.some((c) => c.key === "DELETE /api/me/favorites/d1")).toBe(true));
    expect(heart.getAttribute("aria-pressed")).toBe("false");
  });
});
