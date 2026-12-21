"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { alertError, btnPrimary, btnSecondary, inputClass } from "./ui";
import { useApiClient, useErrorMessage } from "./use-api";

/**
 * The clinic's own report reasons, in the order the API lists them. `other` is the only one that needs the patient's
 * own words, so it is the only one that turns the text field into a requirement.
 */
export const REPORT_REASONS = [
  "wrongClinicDetails",
  "clinicClosedWhenOpen",
  "staffTreatment",
  "longWait",
  "priceDifferent",
  "cleanlinessOrSafety",
  "confirmedBookingCancelled",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

/** The API's own names for the reasons, in the same order: the site speaks Arabic and English, the API speaks these. */
const REASON_VALUES: Record<ReportReason, string> = {
  wrongClinicDetails: "WrongClinicDetails",
  clinicClosedWhenOpen: "ClinicClosedWhenOpen",
  staffTreatment: "StaffTreatment",
  longWait: "LongWait",
  priceDifferent: "PriceDifferent",
  cleanlinessOrSafety: "CleanlinessOrSafety",
  confirmedBookingCancelled: "ConfirmedBookingCancelled",
  other: "Other",
};

/**
 * «بلّغ عن العيادة»: a small link under the clinic's own details, well away from the booking button. It opens one reason
 * from the list and, if the patient wants, a few lines of their own. The clinic is never told who reported it, and the
 * only answer the patient sees is that the report arrived: no outcome is promised, and no status is ever shown.
 */
export function ClinicReport({ slug }: { slug: string }) {
  const t = useTranslations("Clinics");
  const api = useApiClient();
  const errorMessage = useErrorMessage();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!reason) {
      setError(t("reportReasonRequired"));
      return;
    }
    if (reason === "other" && details.trim().length === 0) {
      setError(t("reportDetailsRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.reportClinic(slug, {
        reason: REASON_VALUES[reason],
        details: details.trim() || undefined,
      });
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (sent) {
    return <p className="text-sm text-neutral-600">{t("reportThanks")}</p>;
  }

  if (!open) {
    return (
      <button type="button" className="text-sm underline underline-offset-4" onClick={() => setOpen(true)}>
        {t("reportLink")}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="w-full max-w-xl space-y-3 rounded-xl bg-surface-muted p-4" noValidate>
      <h2 className="font-bold">{t("reportTitle")}</h2>
      <p className="text-sm text-neutral-600">{t("reportHint")}</p>
      <fieldset className="space-y-2">
        <legend className="sr-only">{t("reportReasonLegend")}</legend>
        {REPORT_REASONS.map((value) => (
          <label key={value} className="flex items-start gap-2 text-sm">
            <input
              type="radio"
              name="clinic-report-reason"
              value={value}
              checked={reason === value}
              onChange={() => {
                setReason(value);
                setError(null);
              }}
            />
            <span>{t(`reportReasons.${value}`)}</span>
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="clinic-report-details" className="text-sm font-medium">
          {t("reportDetailsLabel")}
        </label>
        <textarea
          id="clinic-report-details"
          className={`${inputClass} mt-1 w-full`}
          rows={3}
          maxLength={1000}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
        <p className="text-xs text-neutral-500">{t("reportDetailsHint")}</p>
      </div>
      {error ? (
        <p className={alertError} role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button type="submit" className={btnPrimary} disabled={busy}>
          {t("reportSubmit")}
        </button>
        <button type="button" className={btnSecondary} onClick={() => setOpen(false)} disabled={busy}>
          {t("reportCancel")}
        </button>
      </div>
    </form>
  );
}
