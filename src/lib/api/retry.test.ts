import { describe, expect, it, vi } from "vitest";

import { ApiError } from "./errors";
import { isTransientFailure, retryTransient } from "./retry";

const noWait = { delayMs: 0 };

describe("isTransientFailure", () => {
  it("treats a 5xx and a refused connection as worth another try", () => {
    expect(isTransientFailure(new ApiError(502, "INTERNAL_ERROR", "bad gateway"))).toBe(true);
    expect(isTransientFailure(new TypeError("fetch failed"))).toBe(true);
    expect(isTransientFailure(new DOMException("timed out", "TimeoutError"))).toBe(true);
  });

  it("leaves a refusal the patient is meant to read alone", () => {
    expect(isTransientFailure(new ApiError(404, "NOT_FOUND", "gone"))).toBe(false);
    expect(isTransientFailure(new ApiError(400, "VALIDATION_FAILED", "bad"))).toBe(false);
    expect(isTransientFailure(new ApiError(401, "UNAUTHORIZED", "sign in"))).toBe(false);
  });
});

describe("retryTransient", () => {
  it("answers from a later try once the server is awake", async () => {
    const run = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new ApiError(502, "INTERNAL_ERROR", "bad gateway"))
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValue("ok");

    await expect(retryTransient(run, noWait)).resolves.toBe("ok");
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("stops at the last try and keeps the API error", async () => {
    const run = vi.fn<() => Promise<string>>().mockRejectedValue(new ApiError(503, "INTERNAL_ERROR", "down"));

    await expect(retryTransient(run, noWait)).rejects.toBeInstanceOf(ApiError);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("does not retry an answer that will not change", async () => {
    const run = vi.fn<() => Promise<string>>().mockRejectedValue(new ApiError(404, "NOT_FOUND", "gone"));

    await expect(retryTransient(run, noWait)).rejects.toBeInstanceOf(ApiError);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
