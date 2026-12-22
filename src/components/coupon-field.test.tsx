import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { problem, renderWithIntl, stubApi } from "@/test/render";

import { CouponField, type CouponState } from "./coupon-field";

const field = () => screen.getByLabelText("Coupon code") as HTMLInputElement;

function setup(route: (body: Record<string, unknown>) => Response | Promise<Response>) {
  const onChange = vi.fn<(state: CouponState) => void>();
  const calls = stubApi({
    "POST /api/coupons/validate": (_url, init) => route(JSON.parse(init.body as string)),
  });
  const view = renderWithIntl(<CouponField doctorId="d1" serviceId="sv1" onChange={onChange} />);
  return { onChange, calls, view };
}

describe("CouponField", () => {
  it("validates on Apply and shows the saving, reporting the valid code upward", async () => {
    const { onChange, calls } = setup(() => Response.json({ valid: true, discountEgp: 90, totalEgp: 360 }));
    fireEvent.change(field(), { target: { value: "welcome20" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText(/Code WELCOME20 applied: you save/)).toBeTruthy();
    expect(screen.getByText(/EGP\s?90|90\s?EGP/)).toBeTruthy();
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ code: "WELCOME20", doctorId: "d1", serviceId: "sv1" });
    const last = onChange.mock.calls.at(-1)![0];
    expect(last).toMatchObject({ status: "valid", code: "WELCOME20", check: { discountEgp: 90, totalEgp: 360 } });
  });

  // A hidden price keeps the discount hidden too: the code applies, but no amount is printed.
  it("says the discount applied without an amount when the clinic hides prices", async () => {
    const { onChange } = setup(() => Response.json({ valid: true, discountEgp: null, totalEgp: null }));
    fireEvent.change(field(), { target: { value: "SMILE100" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText("Discount applied.")).toBeTruthy();
    expect(screen.queryByText(/EGP/)).toBeNull();
    const last = onChange.mock.calls.at(-1)![0];
    expect(last).toMatchObject({ status: "valid", code: "SMILE100", check: { discountEgp: null, totalEgp: null } });
  });

  it("explains a refused code with the API reason", async () => {
    const { onChange } = setup(() => Response.json({ valid: false, discountEgp: 0, totalEgp: 450, reason: "Expired" }));
    fireEvent.change(field(), { target: { value: "OLDDEAL" } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(await screen.findByText("This offer has expired.")).toBeTruthy();
    expect(onChange.mock.calls.at(-1)![0]).toMatchObject({ status: "invalid" });
  });

  it.each([
    ["NotFound", "This code does not exist."],
    ["PerPatientLimit", "You have already used this code the maximum number of times."],
    ["NotApplicable", "This code does not apply to this doctor or service."],
    ["Exhausted", "This offer has reached its limit of uses."],
  ])("maps reason %s to a friendly message", async (reason, message) => {
    setup(() => Response.json({ valid: false, discountEgp: 0, totalEgp: 0, reason }));
    fireEvent.change(field(), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText(message)).toBeTruthy();
  });

  it("names the refusal with the code the API returns", async () => {
    setup(() => Response.json({ valid: false, discountEgp: 0, totalEgp: 450, code: "COUPON_EXPIRED" }));
    fireEvent.change(field(), { target: { value: "OLDDEAL" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("This coupon code has expired.")).toBeTruthy();
  });

  it.each([
    ["COUPON_INVALID", "This coupon code isn't valid at this clinic."],
    ["COUPON_NOT_STARTED", "This offer has not started yet."],
    ["COUPON_EXHAUSTED", "This offer has reached its limit of uses."],
    ["COUPON_ALREADY_USED", "You have already used this coupon code."],
    ["COUPON_FIRST_BOOKING_ONLY", "This code is for a first booking only."],
  ])("maps coupon code %s to its own sentence", async (code, message) => {
    setup(() => Response.json({ valid: false, discountEgp: 0, totalEgp: 0, code }));
    fireEvent.change(field(), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText(message)).toBeTruthy();
  });

  it("falls back to the generic sentence for a code it does not know", async () => {
    setup(() => Response.json({ valid: false, discountEgp: 0, totalEgp: 0, code: "COUPON_SOMETHING_NEW" }));
    fireEvent.change(field(), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("This coupon code is not valid.")).toBeTruthy();
  });

  it("answers a COUPON_EXPIRED error the API throws with the same sentence", async () => {
    setup(() => Response.json({ code: "COUPON_EXPIRED", status: 422 }, { status: 422 }));
    fireEvent.change(field(), { target: { value: "OLDDEAL" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("This coupon code has expired.")).toBeTruthy();
  });

  it.each([
    ["NotApplicable", "This code does not apply to this doctor or service."],
    ["NoPrice", "There is no price to discount for this visit."],
    ["PerPatientLimit", "You have already used this code the maximum number of times."],
    ["FirstBookingOnly", "This coupon only works on your first booking."],
  ])("keeps the finer reason %s on a COUPON_INVALID answer", async (reason, message) => {
    setup(() => Response.json({ valid: false, discountEgp: 0, totalEgp: 450, code: "COUPON_INVALID", reason }));
    fireEvent.change(field(), { target: { value: "SMILE100" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText(message)).toBeTruthy();
  });

  it("sends the API the cleaned code, not the raw text", async () => {
    const { calls } = setup(() => Response.json({ valid: true, discountEgp: 90, totalEgp: 360 }));
    fireEvent.change(field(), { target: { value: "smile 100" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText(/Code SMILE100 applied/);
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ code: "SMILE100", doctorId: "d1", serviceId: "sv1" });
  });

  it("keeps the older reason wording when the response carries no code", async () => {
    setup(() => Response.json({ valid: false, discountEgp: 0, totalEgp: 450, reason: "NotStarted" }));
    fireEvent.change(field(), { target: { value: "SOON" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("This offer has not started yet.")).toBeTruthy();
  });

  it("stops the box at the API's 20 characters and drops what a code cannot contain", () => {
    setup(() => Response.json({ valid: true, discountEgp: 0, totalEgp: 0 }));
    fireEvent.change(field(), { target: { value: "smile 100%!!abcdefghijklmnop" } });
    expect(field().value).toBe("SMILE100ABCDEFGHIJKL");
    expect(field().maxLength).toBe(20);
  });

  it("reports a network-level API error in plain words", async () => {
    setup(() => problem("RATE_LIMITED", 429));
    fireEvent.change(field(), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText(/Too many attempts/)).toBeTruthy();
  });

  it("validates live shortly after typing stops, and clears when the box is emptied", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { onChange, calls } = setup(() => Response.json({ valid: true, discountEgp: 100, totalEgp: 350 }));
      fireEvent.change(field(), { target: { value: "SM" } });
      await vi.advanceTimersByTimeAsync(1000);
      expect(calls).toHaveLength(0); // too short to check

      fireEvent.change(field(), { target: { value: "SMILE100" } });
      expect(calls).toHaveLength(0); // debounced
      await vi.advanceTimersByTimeAsync(700);
      await waitFor(() => expect(calls).toHaveLength(1));
      expect(await screen.findByText(/Code SMILE100 applied/)).toBeTruthy();

      fireEvent.change(field(), { target: { value: "" } });
      expect(onChange.mock.calls.at(-1)![0]).toEqual({ status: "empty" });
      expect(screen.queryByText(/applied/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
