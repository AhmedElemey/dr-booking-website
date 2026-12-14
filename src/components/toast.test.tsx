import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Toast } from "./toast";

describe("Toast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the message on screen long enough to be read, then closes itself", () => {
    const onClose = vi.fn();
    render(
      <Toast message="Login code: 123456 (test mode)" onClose={onClose} closeLabel="Close" />,
    );

    expect(screen.getByRole("status").textContent).toContain("123456");

    act(() => {
      vi.advanceTimersByTime(29_000);
    });
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("can be closed by hand before the delay runs out", () => {
    const onClose = vi.fn();
    render(<Toast message="Login code: 123456 (test mode)" onClose={onClose} closeLabel="إغلاق" />);

    fireEvent.click(screen.getByRole("button", { name: "إغلاق" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
