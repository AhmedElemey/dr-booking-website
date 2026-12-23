"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Link, usePathname } from "@/i18n/navigation";
import type { Features } from "@/lib/features";

import { useApiClient } from "./use-api";

type Item = { href: string; label: string };

/** Navigation inside the account area; entries of switched-off features are not rendered. */
export function AccountNav({ features }: { features: Partial<Features> }) {
  const t = useTranslations("AccountNav");
  const pathname = usePathname();
  const api = useApiClient();
  // The medical file and the waiting list are the patient's own data, and a clinic switch decides whether
  // they exist for the clinic the patient actually goes to. The deployment-wide answer cannot see a clinic
  // override, so these two entries follow the endpoint's own answer: an endpoint that answers means the
  // patient has the feature somewhere, and one that refuses it (FEATURE_DISABLED) means the link is noise.
  const [ownData, setOwnData] = useState({ records: false, waitingList: false, favorites: false });
  useEffect(() => {
    let cancelled = false;
    api
      .getMyRecords()
      .then(() => !cancelled && setOwnData((prev) => ({ ...prev, records: true })))
      .catch(() => undefined);
    api
      .listWaitingList()
      .then(() => !cancelled && setOwnData((prev) => ({ ...prev, waitingList: true })))
      .catch(() => undefined);
    // Favourites is a per-clinic switch (B17): the endpoint answers with the doctors whose own clinic allows it, so an
    // answer means the patient has somewhere to use this link, and FEATURE_DISABLED means he does not.
    api
      .listFavorites()
      .then(() => !cancelled && setOwnData((prev) => ({ ...prev, favorites: true })))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [api]);

  const items: Item[] = [
    { href: "/account/appointments", label: t("appointments") },
    ...(features.familyAccounts ? [{ href: "/account/family", label: t("family") }] : []),
    ...(ownData.favorites ? [{ href: "/account/favorites", label: t("favorites") }] : []),
    ...(ownData.waitingList ? [{ href: "/account/waiting-list", label: t("waitingList") }] : []),
    ...(ownData.records ? [{ href: "/account/records", label: t("records") }] : []),
    // Settings is not a feature: name, phone and account deletion live there.
    { href: "/account/settings", label: t("settings") },
  ];
  // On a narrow screen the chips scroll sideways; the page the patient is on must still be visible.
  const activeRef = useRef<HTMLAnchorElement | null>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  if (items.length < 2) return null;

  return (
    <nav aria-label={t("label")} className="mb-6 flex gap-2 overflow-x-auto pb-1 text-sm font-semibold">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            ref={active ? activeRef : undefined}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-2 ${
              active ? "bg-primary text-primary-foreground" : "bg-surface-muted hover:bg-border"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
