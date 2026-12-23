"use client";

import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { Link } from "@/i18n/navigation";

import { useApiClient } from "./use-api";

type FavoritesState = {
  enabled: boolean;
  saved: Set<string>;
  toggle: (doctorId: string) => Promise<void>;
  loaded: boolean;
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
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  // A tap that lands before the list arrives must not be undone by the list arriving: the fetch only fills the state
  // while the patient has not touched it.
  const touched = useRef(false);

  useEffect(() => {
    if (!enabled || !signedIn) return;
    let cancelled = false;
    api
      .listFavorites()
      .then((rows) => {
        if (!cancelled && !touched.current) setSaved(new Set(rows.map((row) => row.doctorId)));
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
  // server did not take.
  const toggle = useCallback(
    async (doctorId: string) => {
      touched.current = true;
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
      } catch {
        flip(wasSaved);
      }
    },
    [api, saved],
  );

  const value = useMemo(() => ({ enabled, saved, toggle, loaded }), [enabled, saved, toggle, loaded]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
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
