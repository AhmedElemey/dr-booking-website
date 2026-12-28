"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState, type FormEvent } from "react";

import { Link } from "@/i18n/navigation";
import { hasSettings } from "@/lib/account";
import { ApiError } from "@/lib/api/errors";
import type { PlaceGovernorate, User } from "@/lib/api/types";
import { clinicConfig, dialablePhone } from "@/lib/clinic-config";
import type { Features } from "@/lib/features";
import { MAX_NAME_LENGTH, MIN_NAME_LENGTH, nameIsOnlyDigits } from "@/lib/name";
import { formatEgyptPhone } from "@/lib/phone";

import { LtrNumber, ltrTag } from "./ltr-number";

import { AccountGate } from "./account-gate";
import {
  alertError,
  alertSuccess,
  btnDanger,
  btnGhost,
  btnPrimary,
  btnSecondary,
  card,
  inputClass,
  labelClass,
} from "./ui";
import { useApiClient, useErrorMessage } from "./use-api";

export function SettingsView({ features }: { features: Partial<Features> }) {
  return (
    <AccountGate>
      {(user, helpers) => <Settings user={user} features={features} onSignedOut={helpers.signOut} />}
    </AccountGate>
  );
}

function Toggle({
  label,
  hint,
  checked,
  busy,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  busy: boolean;
  onChange: (next: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div>
        <p id={id} className="font-semibold">
          {label}
        </p>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={busy}
        onClick={() => onChange(!checked)}
        className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
          checked ? "bg-primary" : "bg-border"
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${
            checked ? "end-0.5" : "start-0.5"
          }`}
        />
      </button>
    </div>
  );
}

/** Where the delete-account panel is: closed, asking, sending, or explaining why it stopped. */
type DeleteStep = "idle" | "checking" | "warned" | "confirm" | "busy" | "refused" | "retry" | "done";

function Settings({
  user: initialUser,
  features,
  onSignedOut,
}: {
  user: User;
  features: Partial<Features>;
  onSignedOut: () => void;
}) {
  const t = useTranslations("Settings");
  const common = useTranslations("Common");
  const api = useApiClient();
  const errorMessage = useErrorMessage();
  const nameFieldId = useId();
  const governorateFieldId = useId();
  const cityFieldId = useId();

  const [user, setUser] = useState(initialUser);
  const [prefs, setPrefs] = useState({
    whatsAppOptIn: user.whatsAppOptIn ?? true,
    marketingOptIn: user.marketingOptIn ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  // Name: the app edits it in a dialog; the site opens the field in place, the same way it asks
  // for every other small change.
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(user.fullName ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameBusy, setNameBusy] = useState(false);

  // The patient's own place (item 13): it decides whose clinics show first, and it stays optional.
  const [places, setPlaces] = useState<PlaceGovernorate[]>([]);
  const [placeGovernorateId, setPlaceGovernorateId] = useState(user.governorateId ?? "");
  const [placeCityId, setPlaceCityId] = useState(user.cityId ?? "");
  const [placeBusy, setPlaceBusy] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  // The governorates did not load: the two selects would sit there empty with no way to pick
  // anything, so the page says what happened instead (Ahmed, Dec 22, 2026).
  const [placesFailed, setPlacesFailed] = useState(false);

  useEffect(() => {
    let live = true;
    api
      .getPlaces()
      .then((list) => {
        if (live) setPlaces(list);
      })
      // The rest of the page still works without the list, so this is a message, not a blocked page.
      .catch(() => {
        if (live) setPlacesFailed(true);
      });
    return () => {
      live = false;
    };
  }, [api]);

  const placeCities = places.find((governorate) => governorate.id === placeGovernorateId)?.cities ?? [];

  async function savePlace() {
    setPlaceBusy(true);
    setPlaceError(null);
    setFlash(null);
    try {
      // Both or neither: an empty governorate means the patient took their place back off.
      const saved = await api.updateMe(
        placeGovernorateId && placeCityId
          ? { governorateId: placeGovernorateId, cityId: placeCityId }
          : { clearPlace: true },
      );
      setUser(saved);
      setPlaceGovernorateId(saved.governorateId ?? "");
      setPlaceCityId(saved.cityId ?? "");
      setFlash(t("placeSaved"));
    } catch (err) {
      setPlaceError(errorMessage(err));
    } finally {
      setPlaceBusy(false);
    }
  }

  const [deleteStep, setDeleteStep] = useState<DeleteStep>("idle");
  // Why the delete stopped: the account has history support must look at, or the number is also a clinic account (CS0).
  const [refusal, setRefusal] = useState<"support" | "staff">("support");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function update(patch: Partial<typeof prefs>) {
    const previous = prefs;
    setPrefs({ ...prefs, ...patch });
    setBusy(true);
    setError(null);
    setFlash(null);
    try {
      const saved = await api.updateMe(patch);
      setPrefs({
        whatsAppOptIn: saved.whatsAppOptIn ?? prefs.whatsAppOptIn,
        marketingOptIn: saved.marketingOptIn ?? prefs.marketingOptIn,
        ...patch,
      });
      setFlash(t("saved"));
    } catch (err) {
      setPrefs(previous);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function startNameEdit() {
    setName(user.fullName ?? "");
    setNameError(null);
    setEditingName(true);
  }

  async function saveName(event: FormEvent) {
    event.preventDefault();
    const next = name.trim();
    // The same two refusals the app makes, with the same two sentences.
    if (next.length < MIN_NAME_LENGTH) {
      setNameError(t("nameRequired"));
      return;
    }
    if (next.length > MAX_NAME_LENGTH) {
      setNameError(t("nameTooLong"));
      return;
    }
    // A name made only of digits is not a name, and the clinic reads this one at the door.
    if (nameIsOnlyDigits(next)) {
      setNameError(t("nameDigitsOnly"));
      return;
    }
    if (next === (user.fullName ?? "")) {
      setEditingName(false);
      return;
    }
    setNameBusy(true);
    setNameError(null);
    setFlash(null);
    setError(null);
    try {
      const saved = await api.updateMe({ fullName: next });
      setUser(saved);
      setName(saved.fullName ?? next);
      setEditingName(false);
      setFlash(t("nameSaved"));
    } catch (err) {
      setNameError(errorMessage(err));
    } finally {
      setNameBusy(false);
    }
  }

  /**
   * The API refuses self-deletion when the account has anything clinical, or when a retained visit is not
   * simple: a note or a cancellation reason on a past visit is one of those. The site can see those two
   * fields, so it says so before the confirm step instead of letting the patient press a button that can
   * only end in a refusal. A failed check does not block the attempt.
   */
  async function startDelete() {
    setDeleteStep("checking");
    setDeleteError(null);
    try {
      const past = await api.listAppointments("past", 1, 50);
      const blocked = past.items.some(
        (appointment) => Boolean(appointment.patientNote?.trim() || appointment.cancelReason?.trim()),
      );
      setDeleteStep(blocked ? "warned" : "confirm");
    } catch {
      setDeleteStep("confirm");
    }
  }

  async function removeAccount() {
    setDeleteStep("busy");
    setDeleteError(null);
    try {
      await api.deleteAccount();
    } catch (err) {
      // The session is already gone: show the sign-in panel instead of an error about it.
      if (err instanceof ApiError && err.status === 401) {
        onSignedOut();
        return;
      }
      // Something the patient has to settle with a person (a medical record, a payment, a visit
      // under way). The account is untouched.
      if (err instanceof ApiError && err.code === "ACCOUNT_DELETE_REQUIRES_SUPPORT") {
        setRefusal("support");
        setDeleteStep("refused");
        return;
      }
      // The number is also a clinic account (CS0): deleting it here would take the clinic with it, so the
      // site never does. Same support route, its own words.
      if (err instanceof ApiError && err.code === "STAFF_ACCOUNT_IN_PATIENT_SESSION") {
        setRefusal("staff");
        setDeleteStep("refused");
        return;
      }
      setDeleteError(errorMessage(err));
      setDeleteStep("retry");
      return;
    }
    // The account row is gone, so the API cannot revoke this session any more. The site's own
    // logout clears the httpOnly cookies whatever the API answers.
    try {
      await api.logout();
    } catch {
      // The cookie-clearing response stands even when the call fails.
    }
    setDeleteStep("done");
  }

  const showMarketing = hasSettings(features);

  if (deleteStep === "done") {
    return (
      <div className="max-w-2xl space-y-5">
        <section className={`${card} space-y-4`} aria-live="polite">
          <h2 className="text-xl font-bold">{t("deletedTitle")}</h2>
          <p className="text-muted">{t("deletedBody")}</p>
          <Link href="/" className={btnPrimary}>
            {t("backHome")}
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-5">
      {flash ? (
        <p role="status" className={alertSuccess}>
          {flash}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={alertError}>
          {error}
        </p>
      ) : null}

      <section className={`${card} divide-y divide-border py-1`} aria-labelledby="settings-account">
        <h2 id="settings-account" className="pt-3 text-lg font-bold">
          {t("accountTitle")}
        </h2>
        <div className="py-4">
          {editingName ? null : (
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-muted">{t("nameLabel")}</p>
                <p className="font-semibold break-words">{user.fullName || "—"}</p>
              </div>
              <button type="button" className={btnGhost} onClick={startNameEdit}>
                {t("editName")}
              </button>
            </div>
          )}
          {editingName ? (
            <form onSubmit={saveName} className="mt-3 space-y-2">
              <label htmlFor={nameFieldId} className={labelClass}>
                {t("nameLabel")}
              </label>
              <input
                id={nameFieldId}
                value={name}
                maxLength={MAX_NAME_LENGTH}
                autoFocus
                aria-describedby={`${nameFieldId}-hint`}
                onChange={(event) => {
                  setName(event.target.value);
                  if (nameError) setNameError(null);
                }}
                className={inputClass}
              />
              <p id={`${nameFieldId}-hint`} className="text-sm text-muted">
                {t("nameHint")}
              </p>
              {nameError ? (
                <p role="alert" className={alertError}>
                  {nameError}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <button type="submit" className={btnPrimary} disabled={nameBusy}>
                  {t("save")}
                </button>
                <button
                  type="button"
                  className={btnSecondary}
                  disabled={nameBusy}
                  onClick={() => {
                    setEditingName(false);
                    setNameError(null);
                  }}
                >
                  {common("cancel")}
                </button>
              </div>
            </form>
          ) : null}
        </div>
        <div className="py-4">
          <p className="font-semibold">{t("placeTitle")}</p>
          <p className="text-sm text-muted">{t("placeHint")}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={governorateFieldId} className={labelClass}>
                {t("governorate")}
              </label>
              <select
                id={governorateFieldId}
                className={inputClass}
                value={placeGovernorateId}
                onChange={(event) => {
                  setPlaceGovernorateId(event.target.value);
                  setPlaceCityId("");
                }}
              >
                <option value="">{t("placeNone")}</option>
                {places.map((governorate) => (
                  <option key={governorate.id} value={governorate.id}>
                    {governorate.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={cityFieldId} className={labelClass}>
                {t("city")}
              </label>
              <select
                id={cityFieldId}
                className={inputClass}
                value={placeCityId}
                disabled={!placeGovernorateId}
                onChange={(event) => setPlaceCityId(event.target.value)}
              >
                <option value="">{t("placeNone")}</option>
                {placeCities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {placesFailed ? (
            <p role="alert" className={alertError}>
              {t("placesUnavailable")}
            </p>
          ) : null}
          {placeError ? (
            <p role="alert" className={alertError}>
              {placeError}
            </p>
          ) : null}
          <button type="button" className={btnPrimary} disabled={placeBusy} onClick={savePlace}>
            {t("savePlace")}
          </button>
        </div>
        <div className="py-4">
          <p className="text-sm text-muted">{t("phoneLabel")}</p>
          <p className="font-semibold">
            <LtrNumber>{formatEgyptPhone(user.phone)}</LtrNumber>
          </p>
          <p className="mt-1 text-sm text-muted">{t("phoneHint")}</p>
        </div>
      </section>

      <section className={`${card} divide-y divide-border py-1`} aria-labelledby="settings-messages">
        <h2 id="settings-messages" className="pt-3 text-lg font-bold">
          {t("messagesTitle")}
        </h2>
        {features.whatsappReminders ? (
          <Toggle
            label={t("whatsapp")}
            hint={t("whatsappHint")}
            checked={prefs.whatsAppOptIn}
            busy={busy}
            onChange={(next) => void update({ whatsAppOptIn: next })}
          />
        ) : null}
        {showMarketing ? (
          <Toggle
            label={t("offers")}
            hint={t("offersHint")}
            checked={prefs.marketingOptIn}
            busy={busy}
            onChange={(next) => void update({ marketingOptIn: next })}
          />
        ) : null}
      </section>

      <section
        className={`${card} space-y-3 border-danger/30`}
        aria-labelledby="settings-danger"
      >
        <h2 id="settings-danger" className="text-lg font-bold">
          {t("dangerTitle")}
        </h2>
        <p className="text-sm text-muted">{t("dangerHint")}</p>
        {deleteStep === "idle" ? (
          <button type="button" className={btnDanger} onClick={() => void startDelete()}>
            {t("deleteAccount")}
          </button>
        ) : null}
        {deleteStep === "checking" ? (
          <div className="space-y-3 rounded-xl bg-surface-muted p-4">
            <h3 className="font-bold">{t("deleteTitle")}</h3>
            <p role="status" className="text-sm text-muted">
              {t("checking")}
            </p>
          </div>
        ) : null}
        {deleteStep === "warned" ? (
          <div className="space-y-3 rounded-xl bg-surface-muted p-4">
            <h3 className="font-bold">{t("warnTitle")}</h3>
            <p className="text-sm text-muted">
              {t.rich("warnBody", { phone: formatEgyptPhone(clinicConfig.supportPhone), bdi: ltrTag })}
            </p>
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${dialablePhone()}`} className={btnPrimary}>
                {t("callSupport")}
              </a>
              <Link href="/contact" className={btnSecondary}>
                {t("contact")}
              </Link>
              <button type="button" className={btnGhost} onClick={() => setDeleteStep("idle")}>
                {common("close")}
              </button>
            </div>
          </div>
        ) : null}
        {deleteStep === "confirm" || deleteStep === "busy" || deleteStep === "retry" ? (
          <div className="space-y-3 rounded-xl bg-surface-muted p-4">
            <h3 className="font-bold">{t("deleteTitle")}</h3>
            <p className="text-sm text-muted">{t("deleteBody")}</p>
            {deleteStep === "retry" && deleteError ? (
              <p role="alert" className={alertError}>
                {deleteError}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={btnDanger}
                disabled={deleteStep === "busy"}
                onClick={() => void removeAccount()}
              >
                {deleteStep === "busy"
                  ? t("deleting")
                  : deleteStep === "retry"
                    ? common("retry")
                    : t("deleteConfirm")}
              </button>
              <button
                type="button"
                className={btnSecondary}
                disabled={deleteStep === "busy"}
                onClick={() => {
                  setDeleteStep("idle");
                  setDeleteError(null);
                }}
              >
                {t("deleteCancel")}
              </button>
            </div>
          </div>
        ) : null}
        {deleteStep === "refused" ? (
          <div className="space-y-3 rounded-xl bg-surface-muted p-4">
            <h3 className="font-bold">{t(refusal === "staff" ? "staffTitle" : "supportTitle")}</h3>
            <p className="text-sm text-muted">
              {t.rich(refusal === "staff" ? "staffBody" : "supportBody", {
                phone: formatEgyptPhone(clinicConfig.supportPhone),
                bdi: ltrTag,
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${dialablePhone()}`} className={btnPrimary}>
                {t("callSupport")}
              </a>
              <Link href="/contact" className={btnSecondary}>
                {t("contact")}
              </Link>
              <button type="button" className={btnGhost} onClick={() => setDeleteStep("idle")}>
                {common("close")}
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
