import type { TokenResponse } from "../api/types";

// Cookie/refresh logic of the website's backend-for-frontend. Tokens only ever
// live in httpOnly cookies; browser JavaScript never sees them. This module is
// pure (no Next.js imports) so it can be unit tested with a fake backend.

export const ACCESS_COOKIE = "ml_at";
export const REFRESH_COOKIE = "ml_rt";
export const REFRESH_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export type Tokens = { accessToken?: string; refreshToken?: string };

export type TokenUpdate =
  | {
      type: "set";
      accessToken: string;
      refreshToken: string;
      expiresIn: number;
    }
  | { type: "clear" };

export type BackendCall = (path: string, init: RequestInit) => Promise<Response>;

export type ProxyResult = { response: Response; tokenUpdate?: TokenUpdate };

type CookieJar = {
  set(name: string, value: string, options: CookieOptions): unknown;
  delete(name: string): unknown;
};

export type CookieOptions = {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
};

export function cookieOptions(secure: boolean, maxAge: number): CookieOptions {
  return { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge };
}

/** Writes (or clears) the token cookies on a Next.js cookie jar. */
export function applyTokenUpdate(
  jar: CookieJar,
  update: TokenUpdate | undefined,
  secure: boolean,
) {
  if (!update) return;
  if (update.type === "clear") {
    jar.delete(ACCESS_COOKIE);
    jar.delete(REFRESH_COOKIE);
    return;
  }
  jar.set(
    ACCESS_COOKIE,
    update.accessToken,
    cookieOptions(secure, Math.max(update.expiresIn, 1)),
  );
  jar.set(
    REFRESH_COOKIE,
    update.refreshToken,
    cookieOptions(secure, REFRESH_MAX_AGE_SECONDS),
  );
}

export function tokenUpdateFrom(tokens: TokenResponse): TokenUpdate {
  return {
    type: "set",
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresIn: tokens.expiresIn,
  };
}

export function isSecureRequest(url: string, forwardedProto: string | null) {
  return forwardedProto
    ? forwardedProto.split(",")[0].trim() === "https"
    : url.startsWith("https:");
}

/** Browser-initiated mutations must come from this site (defence in depth next to SameSite=Lax). */
export function isSameOrigin(origin: string | null, host: string | null) {
  if (!origin) return true; // same-origin GETs and non-browser clients send none
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const PROXIED_ROOTS = new Set([
  "me",
  "appointments",
  "doctors",
  "specialties",
  "cities",
  // The governorates and their cities: the place pickers read them, and nothing writes them.
  "places",
  // Phase 2 patient endpoints (the API answers 403 FEATURE_DISABLED for a switched-off feature).
  "waiting-list",
  "payments",
  "coupons",
  "promotions",
  "insurance-providers",
]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only patient/public endpoints are reachable through the browser proxy. */
export function isProxiedPath(segments: string[], method = "GET"): boolean {
  // Only `GET /payments/{id}` is a patient call; the return redirect, webhooks and
  // the mock checkout stay server-to-server.
  if (segments[0] === "payments" && !(segments.length === 2 && UUID.test(segments[1]))) {
    return false;
  }
  // Record attachments are binary downloads: GET only.
  if (
    segments[0] === "me" &&
    segments[1] === "records" &&
    segments.length > 2 &&
    method !== "GET" &&
    method !== "HEAD"
  ) {
    return false;
  }
  // Reading the governorates is a GET; the pickers never write one.
  if (segments[0] === "places" && method !== "GET" && method !== "HEAD") {
    return false;
  }
  // A clinic's switches are read here so a visit can follow its own clinic; the path is one GET and nothing below it.
  if (segments[0] === "features") {
    return segments.length === 1 && (method === "GET" || method === "HEAD");
  }
  // Reporting a clinic is the one call under `clinics/` the browser may make: exactly
  // `POST /clinics/{slug}/reports`, and nothing else there is proxied.
  if (segments[0] === "clinics") {
    return (
      segments.length === 3 &&
      segments[2] === "reports" &&
      method === "POST" &&
      segments.every((s) => s !== "" && s !== "." && s !== ".." && !/[\\/]/.test(s))
    );
  }
  // The public clinic-signup form (dr-booking-backend#290, CS3): exactly `POST /clinic-signups` and nothing
  // below it. It writes one pending request for the console to review; the site never reads one back.
  if (segments[0] === "clinic-signups") {
    return segments.length === 1 && method === "POST";
  }
  return (
    segments.length > 0 &&
    PROXIED_ROOTS.has(segments[0]) &&
    segments.every((s) => s !== "" && s !== "." && s !== ".." && !/[\\/]/.test(s))
  );
}

// Refresh tokens rotate on every use and reuse revokes the whole family, so the
// parallel requests of one page load (all carrying the same expired cookies)
// must share a single refresh call instead of racing each other.
const inflightRefresh = new Map<string, Promise<TokenResponse | null>>();
const RECENT_REFRESH_TTL_MS = 10_000;

export async function refreshTokens(
  refreshToken: string,
  backend: BackendCall,
): Promise<TokenResponse | null> {
  const existing = inflightRefresh.get(refreshToken);
  if (existing) return existing;

  const attempt = (async () => {
    try {
      const res = await backend("/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return null;
      return (await res.json()) as TokenResponse;
    } catch {
      return null;
    }
  })();

  inflightRefresh.set(refreshToken, attempt);
  const timer = setTimeout(
    () => inflightRefresh.delete(refreshToken),
    RECENT_REFRESH_TTL_MS,
  );
  timer.unref?.();
  const result = await attempt;
  if (!result) {
    // Do not memoize failures: a later attempt may legitimately succeed.
    inflightRefresh.delete(refreshToken);
    clearTimeout(timer);
  }
  return result;
}

export function resetRefreshCache() {
  inflightRefresh.clear();
}

const FORWARDED_REQUEST_HEADERS = ["accept", "accept-language", "content-type"];

/**
 * The visitor's own address as the edge saw it, for the one call whose rate limit is per visitor: the
 * clinic-signup form. The site calls the API from its own server, so without this every visitor shares the
 * site's address in the API's per-IP limiter. The other paths keep today's behaviour until the API is
 * configured to trust this proxy.
 */
function visitorAddress(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const chain = headers.get("x-forwarded-for");
  if (!chain) return null;
  // The edge appends the address it saw last; anything to its left came from the caller.
  const parts = chain
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : null;
}

export type ProxyRequest = {
  /** Path below `/api/v1`, including the query string. */
  path: string;
  method: string;
  headers: Headers;
  body?: ArrayBuffer;
  tokens: Tokens;
  backend: BackendCall;
};

function toResponse(upstream: Response): Response {
  const headers = new Headers();
  const type = upstream.headers.get("content-type");
  if (type) headers.set("content-type", type);
  // Attachments: keep the filename and stop the browser guessing a type.
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) headers.set("content-disposition", disposition);
  headers.set("x-content-type-options", "nosniff");
  headers.set("cache-control", "no-store");
  const noBody = upstream.status === 204 || upstream.status === 304;
  return new Response(noBody ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}

/**
 * Forwards a request to the API with the cookie's access token as `Bearer`.
 * On `401` (or an already expired access cookie) it refreshes once, retries, and
 * reports the new tokens so the caller can set the cookies. A failed refresh
 * clears the session.
 */
export async function proxyAuthenticated(req: ProxyRequest): Promise<ProxyResult> {
  const send = (accessToken?: string) => {
    const headers = new Headers();
    for (const name of FORWARDED_REQUEST_HEADERS) {
      const value = req.headers.get(name);
      if (value) headers.set(name, value);
    }
    if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
    // The signup form is limited per visitor; the site's own address would put every visitor in one bucket.
    if (req.path.startsWith("/clinic-signups")) {
      const address = visitorAddress(req.headers);
      if (address) headers.set("x-forwarded-for", address);
    }
    return req.backend(req.path, {
      method: req.method,
      headers,
      body: req.body && req.body.byteLength > 0 ? req.body : undefined,
      cache: "no-store",
    });
  };

  let accessToken = req.tokens.accessToken;
  let tokenUpdate: TokenUpdate | undefined;

  const refresh = async (): Promise<boolean> => {
    if (!req.tokens.refreshToken) return false;
    const fresh = await refreshTokens(req.tokens.refreshToken, req.backend);
    if (!fresh) {
      tokenUpdate = { type: "clear" };
      accessToken = undefined;
      return false;
    }
    tokenUpdate = tokenUpdateFrom(fresh);
    accessToken = fresh.accessToken;
    return true;
  };

  // Access cookie expired by max-age but a refresh token remains: refresh first.
  if (!accessToken) await refresh();

  let upstream = await send(accessToken);
  if (upstream.status === 401 && req.tokens.refreshToken && !tokenUpdate) {
    if (await refresh()) upstream = await send(accessToken);
  }

  return { response: toResponse(upstream), tokenUpdate };
}
