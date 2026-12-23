"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import type { Appointment } from "@/lib/api/types";
import type { Features } from "@/lib/features";

import { useApiClient } from "./use-api";

/**
 * The switches a visit's card should use. The follow-up belongs to the visit's own clinic, and one list can hold visits
 * from several clinics, so each clinic is asked for its own `followUpVisits`: a clinic override cannot be read from the
 * deployment-wide answer (B18). Only the clinics of visits that carry a follow-up date are asked, once each. Until a
 * clinic answers, or when it cannot be reached, the deployment-wide value stands, as in the app.
 */
export function useVisitFeatures(
  appointments: Appointment[],
  features: Partial<Features>,
): (appointment: Appointment) => Partial<Features> {
  const api = useApiClient();
  const [switches, setSwitches] = useState<Record<string, boolean>>({});

  // A string rather than an array, so a reload that brings the same clinics does not ask them again.
  const clinicIds = useMemo(
    () =>
      [...new Set(appointments.filter((a) => a.followUpOn).map((a) => a.clinic.id))].sort().join(","),
    [appointments],
  );

  useEffect(() => {
    if (!clinicIds) return;
    let cancelled = false;
    for (const clinicId of clinicIds.split(",")) {
      api
        .getClinicSwitches(clinicId)
        .then(({ features: own }) => {
          const on = own?.followUpVisits;
          if (!cancelled && typeof on === "boolean") setSwitches((prev) => ({ ...prev, [clinicId]: on }));
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [api, clinicIds]);

  return useCallback(
    (appointment) => ({
      ...features,
      followUpVisits: switches[appointment.clinic.id] ?? features.followUpVisits,
    }),
    [features, switches],
  );
}
