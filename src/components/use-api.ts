"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";

import { createApiClient } from "@/lib/api/client";
import { ApiError, couponCodeKey, couponReasonKey, errorKey } from "@/lib/api/errors";
import { clinicConfig } from "@/lib/clinic-config";
import { formatEgyptPhone, isolateLtr } from "@/lib/phone";

export function useApiClient() {
  const locale = useLocale();
  return useMemo(() => createApiClient(locale), [locale]);
}

/** Maps any thrown value to a localized, user-facing message keyed by the API error `code`. */
export function useErrorMessage() {
  const t = useTranslations("Errors");
  const coupon = useTranslations("Coupon");
  return useCallback(
    (error: unknown) =>
      // A refused coupon names its own reason, which the Coupon namespace words. COUPON_INVALID
      // still carries the finer `reason` ("does not apply to this doctor"), and that is what the
      // patient needs to read.
      error instanceof ApiError && couponCodeKey(error.code) !== "Unknown"
        ? coupon(
            couponCodeKey(error.code) === "COUPON_INVALID" && couponReasonKey(error) !== "Unknown"
              ? `reason.${couponReasonKey(error)}`
              : `code.${couponCodeKey(error.code)}`,
          )
        : t(errorKey(error), {
          // Read by a patient, so the number is shown the way the rest of the site shows it.
          phone: isolateLtr(formatEgyptPhone(clinicConfig.supportPhone)),
        }),
    [t, coupon],
  );
}
