"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import type { PlaceGovernorate, Specialty } from "@/lib/api/types";
import { normalizeEgyptPhone, toAsciiDigits } from "@/lib/phone";

import { alertError, btnPrimary, inputClass, labelClass } from "./ui";
import { useApiClient, useErrorMessage } from "./use-api";

type FieldName =
  | "doctorName"
  | "phone"
  | "specialtyId"
  | "clinicName"
  | "governorateId"
  | "cityId"
  | "syndicateNumber";

const EMPTY: Record<FieldName, string> = {
  doctorName: "",
  phone: "",
  specialtyId: "",
  clinicName: "",
  governorateId: "",
  cityId: "",
  syndicateNumber: "",
};

/**
 * The public clinic-signup form (dr-booking-backend#290, CS3). Its own screen: no patient field and no
 * sign-in — sending a request does not sign the visitor in. The API answers 202 whatever the phone's
 * history, so the page can only ever say the request arrived.
 */
export function ClinicSignupForm({
  specialties,
  places,
}: {
  specialties: Pick<Specialty, "id" | "name">[];
  places: PlaceGovernorate[];
}) {
  const t = useTranslations("Signup");
  const api = useApiClient();
  const errorMessage = useErrorMessage();

  const [values, setValues] = useState<Record<FieldName, string>>(EMPTY);
  const [note, setNote] = useState("");
  const [missing, setMissing] = useState<FieldName[]>([]);
  const [phoneError, setPhoneError] = useState(false);
  const [syndicateError, setSyndicateError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");

  const cities = places.find((place) => place.id === values.governorateId)?.cities ?? [];

  function set(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setMissing((current) => current.filter((name) => name !== field));
    if (field === "phone") setPhoneError(false);
    if (field === "syndicateNumber") setSyndicateError(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, value.trim()]),
    ) as Record<FieldName, string>;
    const blank = (Object.keys(EMPTY) as FieldName[]).filter((field) => !trimmed[field]);
    const phone = normalizeEgyptPhone(toAsciiDigits(trimmed.phone));
    // The syndicate number is digits only, 3 to 20 of them, the same rule the app applies. Arabic-Indic
    // digits are accepted and sent as Latin ones.
    const syndicate = toAsciiDigits(trimmed.syndicateNumber);
    const syndicateValid = /^\d{3,20}$/.test(syndicate);
    setMissing(blank);
    setPhoneError(!phone && !blank.includes("phone"));
    setSyndicateError(!syndicateValid && !blank.includes("syndicateNumber"));
    if (blank.length > 0 || !phone || !syndicateValid) return;

    setStatus("sending");
    setError(null);
    try {
      await api.signupClinic({
        // One name field: the typed name goes in both languages, and the console corrects the
        // translation before the clinic is created.
        doctorNameAr: trimmed.doctorName,
        doctorNameEn: trimmed.doctorName,
        phone,
        specialtyId: trimmed.specialtyId,
        clinicNameAr: trimmed.clinicName,
        clinicNameEn: trimmed.clinicName,
        governorateId: trimmed.governorateId,
        cityId: trimmed.cityId,
        syndicateNumber: syndicate,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setStatus("sent");
    } catch (err) {
      // The switch can be turned off between opening the page and sending the form.
      setError(
        err instanceof ApiError && err.code === "FEATURE_DISABLED"
          ? t("unavailable")
          : errorMessage(err),
      );
      setStatus("idle");
    }
  }

  if (status === "sent") {
    return (
      <div role="status" className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <h2 className="text-2xl font-bold">{t("successTitle")}</h2>
        <p className="text-muted">{t("successBody")}</p>
        <Link href="/" className={btnPrimary}>
          {t("backHome")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field
        id="signup-doctor-name"
        label={t("doctorName")}
        value={values.doctorName}
        onChange={(value) => set("doctorName", value)}
        invalid={missing.includes("doctorName")}
        error={t("required")}
        autoComplete="name"
      />
      <Field
        id="signup-phone"
        label={t("phoneLabel")}
        hint={t("phoneHint")}
        value={values.phone}
        onChange={(value) => set("phone", value)}
        invalid={missing.includes("phone") || phoneError}
        error={phoneError ? t("phoneInvalid") : t("required")}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        dir="ltr"
      />

      <div>
        <label htmlFor="signup-specialty" className={labelClass}>
          {t("specialty")}
        </label>
        <select
          id="signup-specialty"
          className={inputClass}
          value={values.specialtyId}
          onChange={(event) => set("specialtyId", event.target.value)}
          aria-invalid={missing.includes("specialtyId")}
        >
          <option value="">{t("choose")}</option>
          {specialties.map((specialty) => (
            <option key={specialty.id} value={specialty.id}>
              {specialty.name}
            </option>
          ))}
        </select>
        {missing.includes("specialtyId") ? <FieldError>{t("required")}</FieldError> : null}
      </div>

      <Field
        id="signup-clinic-name"
        label={t("clinicName")}
        value={values.clinicName}
        onChange={(value) => set("clinicName", value)}
        invalid={missing.includes("clinicName")}
        error={t("required")}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="signup-governorate" className={labelClass}>
            {t("governorate")}
          </label>
          <select
            id="signup-governorate"
            className={inputClass}
            value={values.governorateId}
            onChange={(event) => {
              set("governorateId", event.target.value);
              set("cityId", "");
            }}
            aria-invalid={missing.includes("governorateId")}
          >
            <option value="">{t("choose")}</option>
            {places.map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </select>
          {missing.includes("governorateId") ? <FieldError>{t("required")}</FieldError> : null}
        </div>
        <div>
          <label htmlFor="signup-city" className={labelClass}>
            {t("city")}
          </label>
          <select
            id="signup-city"
            className={inputClass}
            value={values.cityId}
            onChange={(event) => set("cityId", event.target.value)}
            disabled={cities.length === 0}
            aria-invalid={missing.includes("cityId")}
          >
            <option value="">{t("choose")}</option>
            {cities.map((city) => (
              <option key={city.id} value={city.id}>
                {city.name}
              </option>
            ))}
          </select>
          {missing.includes("cityId") ? <FieldError>{t("required")}</FieldError> : null}
        </div>
      </div>

      <Field
        id="signup-syndicate"
        label={t("syndicateNumber")}
        hint={t("syndicateHint")}
        value={values.syndicateNumber}
        onChange={(value) => set("syndicateNumber", value)}
        invalid={missing.includes("syndicateNumber") || syndicateError}
        error={syndicateError ? t("syndicateInvalid") : t("required")}
        inputMode="numeric"
        dir="ltr"
      />

      <div>
        <label htmlFor="signup-note" className={labelClass}>
          {t("noteLabel")}
        </label>
        <textarea
          id="signup-note"
          className={`${inputClass} min-h-24`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={500}
        />
        <p className="mt-1 text-xs text-muted">{t("noteHint")}</p>
      </div>

      <p className="text-sm text-muted">
        {t.rich("consent", {
          privacy: (chunks) => (
            <Link href="/privacy" className="text-primary underline">
              {chunks}
            </Link>
          ),
        })}
      </p>

      {error ? (
        <p role="alert" className={alertError}>
          {error}
        </p>
      ) : null}

      <button type="submit" disabled={status === "sending"} className={btnPrimary}>
        {status === "sending" ? t("sending") : t("submit")}
      </button>
    </form>
  );
}

function FieldError({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-xs text-danger">{children}</p>;
}

function Field({
  id,
  label,
  hint,
  value,
  onChange,
  invalid,
  error,
  type = "text",
  ...rest
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  error: string;
  type?: string;
  inputMode?: "tel" | "numeric";
  autoComplete?: string;
  dir?: "ltr";
}) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        className={inputClass}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid}
        {...rest}
      />
      {invalid ? <FieldError>{error}</FieldError> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
