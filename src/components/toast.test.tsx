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

  it("starts its delay again when it is mounted for a new code", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Toast
        key="111111"
        message="Login code: 111111 (test mode)"
        onClose={onClose}
        closeLabel="Close"
      />,
    );

    act(() => {
      vi.advanceTimersByTime(20_000);
    });

    // A second code arrives: a new key, so the toast mounts again with a fresh 30 seconds.
    rerender(
      <Toast
        key="222222"
        message="Login code: 222222 (test mode)"
        onClose={onClose}
        closeLabel="Close"
      />,
    );

    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    // 40 seconds after the first code: the first toast's clock would have closed it 10s ago.
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(10_000);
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
