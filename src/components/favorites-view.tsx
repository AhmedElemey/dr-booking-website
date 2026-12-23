"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { ApiError } from "@/lib/api/errors";
import { Link } from "@/i18n/navigation";
import type { FavoriteDoctor } from "@/lib/api/types";

import { DoctorAvatar } from "./doctor-card";
import { btnSecondary, card } from "./ui";
import { useApiClient } from "./use-api";

/** The account's own list of saved doctors. Removing one drops it from the list at once and puts it back on a refusal. */
export function FavoritesView() {
  const t = useTranslations("Favorites");
  const api = useApiClient();
  const [rows, setRows] = useState<FavoriteDoctor[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .listFavorites()
      .then((list) => !cancelled && setRows(list))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [api]);

  async function remove(doctorId: string) {
    const before = rows ?? [];
    setRows(before.filter((row) => row.doctorId !== doctorId));
    try {
      await api.removeFavorite(doctorId);
    } catch (err) {
      // A 404 means it is already gone - a double click or the same list open in another tab - so the row stays removed.
      if (err instanceof ApiError && err.status === 404) return;
      setRows(before);
    }
  }

  if (failed) return <p className="text-sm text-muted">{t("loadFailed")}</p>;
  if (rows === null) return <p className="text-sm text-muted">{t("loading")}</p>;
  if (rows.length === 0) return <p className="text-sm text-muted">{t("empty")}</p>;

  return (
    <ul className="space-y-3">
      {rows.map((doctor) => (
        <li key={doctor.doctorId} className={`${card} flex items-center gap-4`}>
          <DoctorAvatar name={doctor.name} photoUrl={doctor.photoUrl} alt={doctor.name} size="size-14" />
          <div className="min-w-0 flex-1">
            <Link href={`/doctors/${doctor.slug}`} className="font-bold hover:underline">
              {doctor.name}
            </Link>
            <p className="text-sm text-accent">{doctor.specialtyName}</p>
            <p className="text-sm text-muted">
              <Link href={`/clinics/${doctor.clinicSlug}`} className="hover:underline">
                {doctor.clinicName}
              </Link>
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            <Link href={`/doctors/${doctor.slug}/book`} className={btnSecondary}>
              {t("book")}
            </Link>
            <button type="button" onClick={() => void remove(doctor.doctorId)} className="text-xs text-muted hover:text-accent">
              {t("remove")}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
