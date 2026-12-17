"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { Link } from "@/i18n/navigation";
import type { Promotion } from "@/lib/api/types";
import { formatEgp, formatNumber } from "@/lib/datetime";

import { btnSecondary } from "./ui";

function formatValidTo(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-EG", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
  }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}

/** A public offer on the landing page: discount, validity and a copyable coupon code. */
export function OfferCard({ offer }: { offer: Promotion }) {
  const t = useTranslations("Offers");
  const locale = useLocale();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the code is visible to copy by hand.
    }
  }

  const discount =
    offer.discountType === "Percent"
      ? t("percentOff", { value: formatNumber(offer.value, locale) })
      : t("fixedOff", { value: formatEgp(offer.value, locale) });

  // A code belongs to one clinic, so a clinic's own offer names that clinic and its button opens that clinic's
  // doctors. A platform campaign reaches several clinics and keeps the doctors search (the app does the same).
  const clinicName = !offer.platformOffer ? offer.clinicName?.trim() : undefined;
  const clinicSlug = !offer.platformOffer ? offer.clinicSlug?.trim() : undefined;
  const bookHref = clinicSlug ? `/clinics/${clinicSlug}` : "/doctors";

  // The console's banner, when the offer has one, across the top of the card at the 16:9 shape the console asks for.
  // Without one the card is exactly the plain card it has always been.
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      {offer.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- banner hosts are configured per environment by the API
        <img
          src={offer.imageUrl}
          alt=""
          width={640}
          height={360}
          loading="lazy"
          className="aspect-video w-full object-cover"
        />
      ) : null}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-success-soft px-3 py-1 text-sm font-bold text-success">{discount}</span>
          {offer.platformOffer ? (
            <span className="rounded-full border border-primary px-3 py-1 text-sm font-bold text-primary">
              {t("platformOffer")}
            </span>
          ) : null}
        </div>
        <h3 className="text-lg font-bold">{offer.title}</h3>
        {offer.platformOffer ? (
          <p className="text-xs font-semibold text-muted">
            {offer.appliesToAllClinics
              ? t("allClinics")
              : t("selectedClinics", { count: formatNumber(offer.clinicCount ?? 0, locale) })}
          </p>
        ) : clinicName ? (
          <p className="text-xs font-semibold text-muted">{t("atClinic", { clinic: clinicName })}</p>
        ) : null}
        {offer.description ? <p className="text-sm text-muted">{offer.description}</p> : null}
        <p className="text-xs text-muted">{t("validUntil", { date: formatValidTo(offer.validTo, locale) })}</p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          <code
            dir="ltr"
            className="rounded-lg border border-dashed border-primary px-3 py-2 text-sm font-bold tracking-wider"
          >
            {offer.code}
          </code>
          <button type="button" className={btnSecondary} onClick={() => void copy()}>
            {copied ? t("copied") : t("copy")}
          </button>
          <Link href={bookHref} className="text-sm font-semibold text-primary hover:underline">
            {t("bookNow")}
          </Link>
        </div>
      </div>
    </article>
  );
}
