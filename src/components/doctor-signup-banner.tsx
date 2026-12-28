"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import { showDoctorSignupBanner } from "@/lib/doctor-signup";

import { btnSecondary, card, container } from "./ui";
import { useApiClient } from "./use-api";

/**
 * «هل أنت طبيب؟ سجّل عيادتك معنا.» — the home-page banner for a doctor who is new to the platform
 * (dr-booking-backend#290, CS3). It decides its own audience in the browser so the home page stays
 * static: a visitor who is not signed in, or a patient who has never booked. The switch comes from the
 * server, so the banner is absent from the HTML while `clinicSignup` is off.
 */
export function DoctorSignupBanner({ enabled }: { enabled: boolean }) {
  const t = useTranslations("Signup");
  const api = useApiClient();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    async function decide() {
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
        // No session: the visitor the banner is for. Anything else (the API is asleep) hides it
        // rather than asking a patient who may already have a booking to register a clinic.
        if (err instanceof ApiError && err.status === 401) signedOut = true;
        else return;
      }
      if (!cancelled) {
        setVisible(showDoctorSignupBanner({ enabled, signedOut, hasBookings, isPatient }));
      }
    }

    void decide();
    return () => {
      cancelled = true;
    };
  }, [api, enabled]);

  if (!visible) return null;

  return (
    <section className={`${container} py-10`} aria-labelledby="doctor-signup-title">
      <div className={`${card} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="space-y-1">
          <h2 id="doctor-signup-title" className="text-xl font-bold">
            {t("bannerTitle")}
          </h2>
          <p className="text-muted">{t("bannerText")}</p>
        </div>
        <Link href="/register-clinic" className={`${btnSecondary} shrink-0`}>
          {t("bannerCta")}
        </Link>
      </div>
    </section>
  );
}
