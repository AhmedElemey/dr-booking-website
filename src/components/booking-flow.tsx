"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Link } from "@/i18n/navigation";
import { bookingButtonKey } from "@/lib/booking-copy";
import { clinicConfig } from "@/lib/clinic-config";
import { ApiError } from "@/lib/api/errors";
import type { BookingInput } from "@/lib/api/client";
import type { Appointment, AppointmentMode, DoctorProfile, User } from "@/lib/api/types";
import { pricesVisible, type Features } from "@/lib/features";
import {
  formatAppointmentDate,
  formatAppointmentTime,
  formatDateKey,
  formatEgp,
  formatHHmm,
  formatPlain,
} from "@/lib/datetime";
import { buildIcs } from "@/lib/ics";
import { MAX_NAME_LENGTH, nameIsOnlyDigits } from "@/lib/name";
import { formatEgyptPhone } from "@/lib/phone";

import { ltrTag } from "./ltr-number";

import { CouponField, type CouponState } from "./coupon-field";
import { REFERRAL_CODES } from "@/lib/referral";
import { BrandLockup } from "./brand-lockup";
import { FamilyPicker } from "./family-picker";
import { LoginPanel } from "./login-panel";
import { canPayOnline, PayButton } from "./pay-button";
import { PaymentSummary } from "./payment-summary";
import { SlotPicker, type PickedSlot } from "./slot-picker";
import { VideoBadge } from "./video-join";
import {
  alertError,
  btnGhost,
  btnPrimary,
  btnSecondary,
  card,
  inputClass,
  labelClass,
} from "./ui";
import { useApiClient, useErrorMessage } from "./use-api";

type Step = "slot" | "login" | "confirm" | "done";

const STEPS: Step[] = ["slot", "login", "confirm", "done"];
const STEP_LABEL_KEY = {
  slot: "stepSlot",
  login: "stepLogin",
  confirm: "stepConfirm",
  done: "stepDone",
} as const;

/**
 * The half-made booking survives a page reload or a language switch, both of which remount this
 * component. A draft is only ever read back for the same doctor and only while it is fresh.
 */
const DRAFT_KEY = "dr-booking-draft";
const DRAFT_TTL_MS = 30 * 60 * 1000;

type Draft = {
  slug: string;
  picked: PickedSlot;
  serviceId: string;
  note: string;
  fullName: string;
  step: "login" | "confirm";
  savedAt: number;
};

function readDraft(slug: string): Draft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Draft;
    if (draft.slug !== slug || Date.now() - draft.savedAt > DRAFT_TTL_MS) return null;
    return draft;
  } catch {
    return null;
  }
}

function writeDraft(draft: Draft | null) {
  try {
    if (draft) window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage can be full or blocked; the booking then simply starts over.
  }
}

export function BookingFlow({
  doctor,
  features = {},
  initialDate,
}: {
  doctor: DoctorProfile;
  /** Phase-2 feature switches; each extra step of the flow is hidden unless its switch is on. */
  features?: Partial<Features>;
  /** Day to open the picker on, from a `?date=` link such as the waiting list's Book button. */
  initialDate?: string;
}) {
  const t = useTranslations("Booking");
  const locale = useLocale();
  const api = useApiClient();
  const errorMessage = useErrorMessage();

  const [step, setStep] = useState<Step>("slot");
  // The step's own block, so a step change can put the patient at its first field instead of leaving them at the
  // bottom of the previous one (QA item 12).
  const stepArea = useRef<HTMLDivElement | null>(null);
  const [picked, setPicked] = useState<PickedSlot | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [serviceId, setServiceId] = useState("");
  const [note, setNote] = useState("");
  // «عرفتنا منين» (F10): optional, so it starts empty and the booking goes through without it.
  const [referral, setReferral] = useState("");
  const [fullName, setFullName] = useState("");
  // The server refused a booking because the account has no name, even though this screen had one: the
  // next attempt must write the name to the account even when it matches what the screen already shows.
  const [nameRefused, setNameRefused] = useState(false);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [memberId, setMemberId] = useState("");
  const [mode, setMode] = useState<AppointmentMode>("InPerson");
  const [insuranceId, setInsuranceId] = useState("");
  const [memberNumber, setMemberNumber] = useState("");
  const [coupon, setCoupon] = useState<CouponState>({ status: "empty" });

  // Restore the draft after mount, so a reload or a language switch does not lose the picked slot.
  useEffect(() => {
    const draft = readDraft(doctor.slug);
    if (!draft) return;
    let cancelled = false;
    void (async () => {
      const me = draft.step === "confirm" ? await api.getMe().catch(() => null) : null;
      if (cancelled) return;
      setPicked(draft.picked);
      setServiceId(draft.serviceId);
      setNote(draft.note);
      setFullName(draft.fullName || me?.fullName || "");
      if (me && me.role === "Patient") {
        setUser(me);
        setStep("confirm");
      } else {
        setStep("login");
      }
    })();
    return () => {
      cancelled = true;
    };
    // Runs once per doctor: a language switch remounts the component and reads the draft again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctor.slug]);

  // Keep the draft in step with what the patient has filled in.
  useEffect(() => {
    if (!picked || (step !== "login" && step !== "confirm")) {
      writeDraft(null);
      return;
    }
    writeDraft({ slug: doctor.slug, picked, serviceId, note, fullName, step, savedAt: Date.now() });
  }, [picked, step, serviceId, note, fullName, doctor.slug]);

  const offersVideo = Boolean(features.videoConsultation && doctor.offersVideo);
  const insuranceOptions = features.insurance ? (doctor.insuranceProviders ?? []) : [];

  function enterConfirm(next: User) {
    if (next.role !== "Patient") {
      setError(t("clinicAccount"));
      setStep("login");
      return;
    }
    setUser(next);
    setFullName(next.fullName ?? "");
    setError(null);
    setStep("confirm");
  }

  // Guests browse freely; login happens only once a slot is chosen.
  async function continueFromSlot() {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      enterConfirm(user ?? (await api.getMe()));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setStep("login");
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!picked || !user) return;
    const name = fullName.trim();
    if (!name) {
      setError(t("fullNameRequired"));
      return;
    }
    // The API keeps a name up to 200 characters; saying so here beats its generic "some data is invalid".
    if (name.length > MAX_NAME_LENGTH) {
      setError(t("fullNameTooLong"));
      return;
    }
    // This screen writes the name back to the account (updateMe below), so the same refusal the
    // settings page makes belongs here too: a name that is only digits is not a name.
    if (nameIsOnlyDigits(name)) {
      setError(t("fullNameDigitsOnly"));
      return;
    }
    if (insuranceId && !memberNumber.trim()) {
      setError(t("memberNumberRequired"));
      return;
    }
    if (coupon.status === "checking" || coupon.status === "invalid") {
      setError(coupon.status === "invalid" ? coupon.message : t("couponChecking"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (name !== (user.fullName ?? "") || nameRefused) {
        setUser(await api.updateMe({ fullName: name }));
        setNameRefused(false);
      }
      // Feature-only fields are sent only while their feature is on.
      const input: BookingInput = {
        slotId: picked.slot.id,
        serviceId: serviceId || undefined,
        patientNote: note.trim() || undefined,
        ...(features.familyAccounts && memberId ? { familyMemberId: memberId } : {}),
        ...(offersVideo ? { mode } : {}),
        ...(insuranceOptions.length > 0 && insuranceId
          ? { insurance: { providerId: insuranceId, memberNumber: memberNumber.trim() } }
          : {}),
        ...(features.promotions && coupon.status === "valid" ? { couponCode: coupon.code } : {}),
        ...(features.referralSource && referral ? { referralSource: referral } : {}),
      };
      const booked = await api.bookAppointment(input);
      setAppointment(booked);
      writeDraft(null);
      setStep("done");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        setStep("login");
      } else if (
        err instanceof ApiError &&
        (err.code === "SLOT_TAKEN" ||
          err.code === "SLOT_IN_PAST" ||
          err.code === "SLOT_UNAVAILABLE" ||
          err.code === "CLINIC_CLOSED")
      ) {
        // Someone else got there first, or the time has already passed: either way the list on screen is
        // stale, so pick again from fresh availability.
        setPicked(null);
        setRefreshKey((n) => n + 1);
        setStep("slot");
      } else if (err instanceof ApiError && err.code === "PATIENT_NAME_REQUIRED") {
        // The account on the server has no name, so no retry can help: say it and put the patient on the
        // field that fixes it, without leaving the step.
        setError(t("nameRequiredByServer"));
        setNameRefused(true);
        document.getElementById("b-name")?.focus();
        return;
      }
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function downloadIcs() {
    if (!appointment) return;
    const blob = new Blob(
      [buildIcs(appointment, t("calendarSummary", { name: doctor.name }), {
          name: appointment.clinic.name,
          slug: clinicConfig.slug,
        })],
      { type: "text/calendar;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${clinicConfig.slug}-appointment.ics`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // A new step starts at its first field. The header is sticky, so the field is centred rather than pinned to the
  // top edge, and a patient who prefers less motion gets an instant jump.
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    const area = stepArea.current;
    if (!area) return;
    const field = area.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea");
    const target = field ?? area;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    target.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: field ? "center" : "start" });
  }, [step]);

  const currentIndex = STEPS.indexOf(step);
  const service = doctor.services.find((s) => s.id === serviceId);
  const basePrice = service?.priceEgp ?? doctor.consultationFeeEgp ?? null;
  // A hidden price keeps the discount amount hidden too, so a null counts as nothing to subtract.
  const discount = coupon.status === "valid" ? (coupon.check.discountEgp ?? 0) : 0;
  const total = basePrice == null ? null : Math.max(0, basePrice - discount);
  // The clinic shows prices; a doctor who hides his own leaves basePrice null, and the summary says where the price is.
  const pricesOn = pricesVisible(features);
  const showPrice = basePrice != null && pricesOn;
  // The appointment the API returns still carries its amounts, so the confirmation reads the doctor's own answer
  // instead: a doctor who hides his prices gets the same line the earlier steps show, never the price or the total
  // (item 15, success screen).
  const pricesHidden = pricesOn && basePrice == null;

  return (
    <div className="space-y-8" ref={stepArea}>
      <ol aria-label={t("progress")} className="flex flex-wrap gap-2">
        {STEPS.map((s, index) => (
          <li
            key={s}
            aria-current={s === step ? "step" : undefined}
            className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold ${
              s === step
                ? "bg-primary text-primary-foreground"
                : index < currentIndex
                  ? "bg-accent-soft text-accent"
                  : "bg-surface-muted text-muted"
            }`}
          >
            <span aria-hidden="true">
              {formatPlain(index + 1, locale)}
            </span>
            {t(STEP_LABEL_KEY[s])}
          </li>
        ))}
      </ol>

      {error ? (
        <p role="alert" className={alertError}>
          {error}
        </p>
      ) : null}

      {step === "slot" ? (
        <section className="space-y-6">
          <SlotPicker
            doctorSlug={doctor.slug}
            timezone={doctor.clinic.timezone}
            initialDate={initialDate}
            selectedSlotId={picked?.slot.id}
            onSelect={(next) => {
              setPicked(next);
              setError(null);
            }}
            refreshKey={refreshKey}
            features={features}
            serviceId={serviceId || undefined}
          />
          {picked ? (
            <div className={`${card} flex flex-wrap items-center justify-between gap-4`}>
              <div>
                <p className="text-sm text-muted">{t("selected")}</p>
                <p className="font-bold">
                  {formatDateKey(picked.date, locale)} — {formatHHmm(picked.slot.local, locale)}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void continueFromSlot()}
                className={btnPrimary}
              >
                {t("continue")}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      {step === "login" ? (
        <section className={`${card} max-w-lg space-y-4`}>
          <BrandLockup className="h-9 w-auto" />
          <h2 className="text-xl font-bold">{t("loginTitle")}</h2>
          <p className="text-muted">{t("loginText")}</p>
          <LoginPanel
            onSuccess={({ user: signedIn }) => {
              enterConfirm(signedIn);
            }}
          />
          <button type="button" className={btnGhost} onClick={() => setStep("slot")}>
            {t("changeSlot")}
          </button>
        </section>
      ) : null}

      {step === "confirm" && picked && user ? (
        <form onSubmit={confirm} className="grid gap-6 lg:grid-cols-[1fr_20rem]" noValidate>
          <div className={`${card} space-y-5`}>
            <p className="text-sm text-muted">
              {t.rich("signedInAs", { phone: formatEgyptPhone(user.phone), bdi: ltrTag })}
            </p>

            <div>
              <label htmlFor="b-name" className={labelClass}>
                {t("fullName")}
              </label>
              <input
                id="b-name"
                maxLength={MAX_NAME_LENGTH}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                aria-describedby="b-name-hint"
                className={inputClass}
              />
              <p id="b-name-hint" className="mt-1 text-xs text-muted">
                {t("fullNameHint")}
              </p>
            </div>

            {features.familyAccounts ? (
              <FamilyPicker value={memberId} onChange={setMemberId} />
            ) : null}

            {doctor.services.length > 0 ? (
              <div>
                <label htmlFor="b-service" className={labelClass}>
                  {t("service")}
                </label>
                <select
                  id="b-service"
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">{t("noService")}</option>
                  {doctor.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {offersVideo ? (
              <fieldset>
                <legend className={labelClass}>{t("visitType")}</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["InPerson", "Video"] as const).map((option) => (
                    <label
                      key={option}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${
                        mode === option ? "border-primary bg-accent-soft" : "border-border bg-surface"
                      }`}
                    >
                      <input
                        type="radio"
                        name="b-mode"
                        value={option}
                        checked={mode === option}
                        onChange={() => setMode(option)}
                        className="mt-1"
                      />
                      <span>
                        <span className="block font-semibold">{t(`mode.${option}`)}</span>
                        <span className="text-muted">{t(`modeHint.${option}`)}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}

            {insuranceOptions.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="b-insurance" className={labelClass}>
                    {t("insurance")}
                  </label>
                  <select
                    id="b-insurance"
                    value={insuranceId}
                    onChange={(e) => setInsuranceId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">{t("noInsurance")}</option>
                    {insuranceOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                {insuranceId ? (
                  <div>
                    <label htmlFor="b-member-number" className={labelClass}>
                      {t("memberNumber")}
                    </label>
                    <input
                      id="b-member-number"
                      value={memberNumber}
                      onChange={(e) => setMemberNumber(e.target.value)}
                      dir="ltr"
                      maxLength={40}
                      autoComplete="off"
                      className={inputClass}
                    />
                  </div>
                ) : null}
                <p className="text-xs text-muted sm:col-span-2">{t("insuranceHint")}</p>
              </div>
            ) : null}

            {features.promotions ? (
              <CouponField doctorId={doctor.id} serviceId={serviceId || undefined} onChange={setCoupon} />
            ) : null}

            {features.referralSource ? (
              <div>
                <label htmlFor="b-referral" className={labelClass}>
                  {t("referralTitle")}
                </label>
                <p className="mb-1 text-xs text-muted">{t("referralHint")}</p>
                <select
                  id="b-referral"
                  value={referral}
                  onChange={(e) => setReferral(e.target.value)}
                  className={inputClass}
                >
                  <option value="">{t("referralSkip")}</option>
                  {REFERRAL_CODES.map((code) => (
                    <option key={code} value={code}>
                      {t(`referral_${code}`)}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label htmlFor="b-note" className={labelClass}>
                {t("note")}
              </label>
              <textarea
                id="b-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder={t("notePlaceholder")}
                className={inputClass}
              />
            </div>
          </div>

          <aside className={`${card} space-y-4 self-start`}>
            <h2 className="font-bold">{t("summary")}</h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-muted">{t("doctor")}</dt>
                <dd className="font-semibold">{doctor.name}</dd>
              </div>
              <div>
                <dt className="text-muted">{t("clinic")}</dt>
                <dd className="font-semibold">{doctor.clinic.name}</dd>
                <dd className="text-muted">{doctor.clinic.address}</dd>
              </div>
              <div>
                <dt className="text-muted">{t("dateTime")}</dt>
                <dd className="font-semibold">
                  {formatDateKey(picked.date, locale)} — {formatHHmm(picked.slot.local, locale)}
                </dd>
              </div>
              {offersVideo && mode === "Video" ? (
                <div>
                  <dt className="text-muted">{t("visitType")}</dt>
                  <dd>
                    <VideoBadge />
                  </dd>
                </div>
              ) : null}
              {service?.priceEgp != null && !showPrice ? (
                <div>
                  <dt className="text-muted">{service.name}</dt>
                  <dd>{formatEgp(service.priceEgp, locale)}</dd>
                </div>
              ) : null}
            </dl>
            {showPrice && basePrice != null && total != null ? (
              <PaymentSummary
                appointment={{ priceEgp: basePrice, discountEgp: discount, totalEgp: total }}
                showStatus={false}
              />
            ) : null}
            {pricesOn && basePrice == null ? (
              <p className="text-sm text-muted">{t("priceAtClinic")}</p>
            ) : null}
            <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent">
              {features.onlinePayments ? t("payAtClinicOrOnline") : t("payAtClinic")}
            </p>
            <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
              {busy ? t("confirming") : t(bookingButtonKey(features))}
            </button>
            <button
              type="button"
              disabled={busy}
              className={`${btnGhost} w-full`}
              onClick={() => setStep("slot")}
            >
              {t("changeSlot")}
            </button>
          </aside>
        </form>
      ) : null}

      {step === "done" && appointment ? (
        <section className={`${card} max-w-xl space-y-5`} aria-live="polite">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-full bg-success-soft text-2xl text-success"
            >
              ✓
            </span>
            <div>
              <h2 className="text-xl font-bold">
                {t(appointment.status === "Pending" ? "successPendingTitle" : "successTitle")}
              </h2>
              <p className="text-sm text-muted">
                {t(appointment.status === "Pending" ? "successPendingText" : "successText")}
              </p>
            </div>
          </div>
          <dl className="space-y-3 rounded-xl bg-surface-muted p-4 text-sm">
            <div>
              <dt className="text-muted">{t("doctor")}</dt>
              <dd className="font-semibold">{appointment.doctor.name}</dd>
            </div>
            {features.familyAccounts && appointment.familyMember ? (
              <div>
                <dt className="text-muted">{t("bookedFor")}</dt>
                <dd className="font-semibold">{appointment.familyMember.fullName}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-muted">{t("dateTime")}</dt>
              <dd className="font-semibold">
                {formatAppointmentDate(appointment, locale)} —{" "}
                {formatAppointmentTime(appointment, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t("clinic")}</dt>
              <dd className="font-semibold">{appointment.clinic.name}</dd>
              <dd className="text-muted">{appointment.clinic.address}</dd>
            </div>
          </dl>
          {appointment.mode === "Video" && features.videoConsultation ? (
            <p className="flex items-center gap-2 text-sm">
              <VideoBadge /> <span className="text-muted">{t("videoNote")}</span>
            </p>
          ) : null}
          {pricesHidden ? (
            <p className="text-sm text-muted">{t("priceAtClinic")}</p>
          ) : pricesOn && appointment.priceEgp != null ? (
            <PaymentSummary appointment={appointment} showStatus={Boolean(features.onlinePayments)} />
          ) : null}
          <p className="text-sm text-muted">
            {features.onlinePayments && canPayOnline(appointment)
              ? t("payAtClinicOrOnline")
              : t("payAtClinic")}
          </p>
          <div className="flex flex-wrap gap-3">
            {features.onlinePayments && canPayOnline(appointment) ? (
              <PayButton appointmentId={appointment.id} pending={appointment.paymentStatus === "Pending"} />
            ) : null}
            <button type="button" onClick={downloadIcs} className={btnSecondary}>
              {t("addToCalendar")}
            </button>
            <Link href="/account/appointments" className={btnPrimary}>
              {t("viewAppointments")}
            </Link>
            <Link href="/doctors" className={btnGhost}>
              {t("backToDoctors")}
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
