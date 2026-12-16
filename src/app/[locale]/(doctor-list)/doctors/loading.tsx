"use client";

import { useTranslations } from "next-intl";

import { card, container } from "@/components/ui";

/**
 * Shown while the doctor list is being fetched. A sleeping API can take a while to answer, and a
 * page that says it is loading is better than a page that looks stuck or gives up.
 *
 * The list sits in its own route group (`(doctor-list)`) so this file covers the list only: a
 * loading.tsx under `doctors/` would also be shown on a doctor's profile and on the booking page,
 * where "loading the doctors list" is the wrong thing to say.
 */
export default function DoctorsLoading() {
  const t = useTranslations("Doctors");

  return (
    <main className={`${container} py-10`} aria-busy="true">
      <h1 className="mb-6 text-3xl font-bold">{t("title")}</h1>
      <p role="status" className="mb-6 text-muted">
        {t("loading")}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className={`${card} h-28 animate-pulse bg-surface-muted`} aria-hidden="true" />
        ))}
      </div>
    </main>
  );
}
