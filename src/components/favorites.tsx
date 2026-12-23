"use client";

import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { ApiError } from "@/lib/api/errors";
import { Link } from "@/i18n/navigation";

import { useApiClient } from "./use-api";

type FavoritesState = {
  enabled: boolean;
  saved: Set<string>;
  toggle: (doctorId: string) => Promise<void>;
  loaded: boolean;
  /** The API's own sentence for a refusal the patient should read (409 favourites full, a doctor no longer listed). */
  error: string | null;
  dismissError: () => void;
};

const FavoritesContext = createContext<FavoritesState | null>(null);

/**
 * The patient's favourites, read once per page and shared by every heart on it. The list is fetched only when the
 * feature is on and the visitor is signed in: a signed-out visitor gets no request and no state, and the heart sends
 * them to sign in instead.
 */
export function FavoritesProvider({
  enabled,
  signedIn,
  children,
}: {
  enabled: boolean;
  signedIn: boolean;
  children: React.ReactNode;
}) {
  const api = useApiClient();
  const t = useTranslations("Favorites");
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  // A tap that lands before the list arrives must not be undone by the list arriving. The list is merged in, not
  // applied over the top: every doctor the patient has already tapped keeps the state the tap gave it, and the rest
  // take the server's.
  const touched = useRef<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !signedIn) return;
    let cancelled = false;
    api
      .listFavorites()
      .then((rows) => {
        if (cancelled) return;
        setSaved((prev) => {
          const next = new Set(rows.map((row) => row.doctorId));
          touched.current.forEach((id) => (prev.has(id) ? next.add(id) : next.delete(id)));
          return next;
        });
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [api, enabled, signedIn]);

  // The heart answers at once and the request follows; a refusal puts it back, so the button never claims a save the
  // server did not take. A refused save says why: the 101st favourite answers 409 with the MSA sentence the patient is
  // meant to read. A 404 on removal is not a failure - a double tap or a second tab has already removed it - so it is
  // taken as success rather than flipping the heart back to saved.
  const toggle = useCallback(
    async (doctorId: string) => {
      touched.current.add(doctorId);
      setError(null);
      const wasSaved = saved.has(doctorId);
      const flip = (on: boolean) =>
        setSaved((prev) => {
          const next = new Set(prev);
          if (on) next.add(doctorId);
          else next.delete(doctorId);
          return next;
        });
      flip(!wasSaved);
      try {
        if (wasSaved) await api.removeFavorite(doctorId);
        else await api.addFavorite(doctorId);
      } catch (err) {
        if (wasSaved && err instanceof ApiError && err.status === 404) return;
        flip(wasSaved);
        if (err instanceof ApiError) setError(err.detail ?? err.message);
        else setError(t("saveFailed"));
      }
    },
    [api, saved, t],
  );

  const dismissError = useCallback(() => setError(null), []);

  const value = useMemo(
    () => ({ enabled, saved, toggle, loaded, error, dismissError }),
    [enabled, saved, toggle, loaded, error, dismissError],
  );
  return (
    <FavoritesContext.Provider value={value}>
      {children}
      {error ? (
        <div
          role="status"
          className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-lg bg-black/85 px-4 py-3 text-sm text-white shadow-lg"
        >
          <div className="flex items-start gap-3">
            <p className="flex-1">{error}</p>
            <button type="button" onClick={dismissError} className="text-xs text-white/70 hover:text-white">
              {t("dismiss")}
            </button>
          </div>
        </div>
      ) : null}
    </FavoritesContext.Provider>
  );
}

/** The heart. Absent when the feature is off; a link to sign-in for a visitor with no account. */
export function FavoriteButton({ doctorId, signedIn }: { doctorId: string; signedIn: boolean }) {
  const t = useTranslations("Favorites");
  const state = useContext(FavoritesContext);

  if (!signedIn) {
    return (
      <Link
        href="/account/settings"
        aria-label={t("add")}
        className="inline-flex size-9 items-center justify-center rounded-full border border-black/10 text-muted hover:text-accent"
      >
        <HeartIcon filled={false} />
      </Link>
    );
  }
  if (!state || !state.enabled) return null;

  const isSaved = state.saved.has(doctorId);
  return (
    <button
      type="button"
      aria-pressed={isSaved}
      aria-label={isSaved ? t("remove") : t("add")}
      title={isSaved ? t("remove") : t("add")}
      onClick={() => void state.toggle(doctorId)}
      className={`inline-flex size-9 items-center justify-center rounded-full border border-black/10 hover:text-accent ${
        isSaved ? "text-accent" : "text-muted"
      }`}
    >
      <HeartIcon filled={isSaved} />
    </button>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 0 : 1.6}
      className="size-5"
    >
      <path d="M10 16.5S3.5 12.6 3.5 8.2a3.4 3.4 0 0 1 6.5-1.4 3.4 3.4 0 0 1 6.5 1.4c0 4.4-6.5 8.3-6.5 8.3Z" />
    </svg>
  );
}
