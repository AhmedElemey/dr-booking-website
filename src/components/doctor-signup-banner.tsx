"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import { showDoctorSignupBanner } from "@/lib/doctor-signup";

import { container } from "./ui";
import { useApiClient } from "./use-api";

/**
 * «هل أنت طبيب؟ سجّل عيادتك معنا.» — the home-page banner for a doctor who is new to the platform
 * (dr-booking-backend#290, CS3). It decides its own audience in the browser so the home page stays
 * static: a visitor who is not signed in, or a patient who has never booked. The switch is checked in
 * the browser so a stale server-side fallback cannot keep the banner hidden.
 */
export function DoctorSignupBanner({ enabled: serverEnabled }: { enabled: boolean }) {
  const locale = useLocale();
  const isArabic = locale === "ar";
  const bannerLayout = isArabic
    ? "flex items-center gap-3 py-3 sm:gap-5 sm:py-5"
    : "grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-3 py-3 sm:flex sm:items-center sm:gap-5 sm:py-5";
  const t = useTranslations("Signup");
  const api = useApiClient();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function decide() {
      // The server snapshot is only a recheck signal. The browser response is authoritative.
      setVisible(false);
      let browserEnabled = false;
      try {
        const result = await api.getFeatures();
        browserEnabled = result.features?.clinicSignup === true;
      } catch {
        return;
      }
      if (!browserEnabled) return;

      let signedOut = false;
      let isPatient = false;
      let hasBookings = false;
      try {
        const me = await api.getMe();
        isPatient = me.role === "Patient";
        if (isPatient) {
          const upcoming = await api.listAppointments("upcoming", 1, 1);
          hasBookings = upcoming.totalCount > 0;
          if (!hasBookings) {
            const past = await api.listAppointments("past", 1, 1);
            hasBookings = past.totalCount > 0;
          }
        }
      } catch (err) {
        // No session: the visitor the banner is for. Any other error hides it.
        if (err instanceof ApiError && err.status === 401) signedOut = true;
        else return;
      }
      if (!cancelled) {
        setVisible(
          showDoctorSignupBanner({
            enabled: browserEnabled,
            signedOut,
            hasBookings,
            isPatient,
          }),
        );
      }
    }

    void decide();
    return () => {
      cancelled = true;
    };
  }, [api, serverEnabled]);

  if (!visible) return null;

  return (
    <section
      aria-labelledby="doctor-signup-title"
      className={`relative overflow-hidden ${isArabic ? "bg-gradient-to-l" : "bg-gradient-to-r"} from-[#0f766e] via-[#0d8a7d] to-[#115e59] text-white`}
    >
      <div aria-hidden="true" className="absolute -start-10 -top-16 size-48 rounded-full bg-white/10" />
      <div aria-hidden="true" className="absolute start-1/3 -bottom-24 size-56 rounded-full bg-[#ffc53d]/20 blur-2xl" />
      <div className={`${container} relative ${bannerLayout}`}>
        <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#0f766e] shadow-lg sm:size-16">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-7 sm:size-9"
          >
            <path d="M6 3H5a1 1 0 0 0-1 1v5a5 5 0 0 0 10 0V4a1 1 0 0 0-1-1h-1" />
            <path d="M9 14v1a5 5 0 0 0 10 0v-2" />
            <circle cx="19" cy="11" r="2" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="mb-1 hidden w-fit rounded-full bg-[#ffc53d] px-3 text-xs font-bold text-[#0f172a] sm:block">
            {t("bannerForDoctors")}
          </p>
          <h2 id="doctor-signup-title" className="text-[15px] font-extrabold leading-snug sm:text-2xl">
            {t("bannerTitle")}
          </h2>
          <p className="hidden text-sm opacity-90 sm:block">{t("bannerText")}</p>
        </div>
        <Link href="/register-clinic" className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[#ffc53d] px-4 text-sm font-extrabold text-[#0f172a] shadow-lg ${isArabic ? "" : "col-span-2 w-full justify-center sm:col-auto sm:w-auto"} sm:px-7 sm:text-base`}>
          {t("bannerCta")}
          <span aria-hidden="true">{isArabic ? "←" : "→"}</span>
        </Link>
      </div>
    </section>
  );
}
