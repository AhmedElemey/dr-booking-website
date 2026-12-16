// Retrying a read whose failure is the server waking up, not the request being wrong.

import { ApiError } from "./errors";

/** What a sleeping or restarting API looks like: a 5xx from the gateway, a refused socket, or a timeout. */
export function isTransientFailure(error: unknown): boolean {
  if (error instanceof ApiError) return error.status >= 500;
  if (error instanceof TypeError) return true; // fetch: DNS, refused connection, reset
  if (error instanceof DOMException) {
    return error.name === "TimeoutError" || error.name === "AbortError";
  }
  return false;
}

export type RetryOptions = {
  /** Tries in total, the first one included. */
  attempts?: number;
  /** Wait before the second try; it doubles for each try after that. */
  delayMs?: number;
};

/**
 * Runs `run` again while it fails in a way that a retry can fix. The last failure is thrown, so
 * the caller still gets the API error and can show its own message.
 */
export async function retryTransient<T>(
  run: () => Promise<T>,
  { attempts = 3, delayMs = 1500 }: RetryOptions = {},
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
      if (attempt === attempts || !isTransientFailure(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    }
  }
  throw lastError;
}
