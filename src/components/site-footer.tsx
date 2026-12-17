import { useLocale, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { brandName, brandTagline } from "@/lib/clinic-config";
import { formatPlain } from "@/lib/datetime";
import type { Features } from "@/lib/features";

import { BrandLockup } from "./brand-lockup";

export function SiteFooter({ features }: { features: Pick<Features, "website"> }) {
  const t = useTranslations("Footer");
  const locale = useLocale();
  const nav = useTranslations("Nav");

  return (
    <footer className="mt-16 bg-night text-night-foreground">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-lg font-bold">
            <BrandLockup surface="dark" alt={brandName(locale)} className="h-8 w-auto" />
          </div>
          <p className="max-w-xs text-sm opacity-75">{brandTagline(locale)}</p>
          <p className="max-w-xs text-sm opacity-60">{t("forClinics")}</p>
        </div>

        <FooterColumn title={t("explore")}>
          {features.website ? (
            <>
              <Link href="/doctors">{nav("doctors")}</Link>
              <Link href="/account/appointments">{nav("myAppointments")}</Link>
            </>
          ) : (
            <Link href="/">{nav("home")}</Link>
          )}
        </FooterColumn>

        <FooterColumn title={t("company")}>
          <Link href="/about">{nav("about")}</Link>
          <Link href="/contact">{nav("contact")}</Link>
        </FooterColumn>

        <FooterColumn title={t("legal")}>
          <Link href="/terms">{t("terms")}</Link>
          <Link href="/privacy">{t("privacy")}</Link>
        </FooterColumn>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs opacity-60">
        {t("rights", { year: formatPlain(new Date().getFullYear(), locale) })}
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold opacity-90">{title}</h2>
      <div className="flex flex-col gap-2 text-sm opacity-75 [&_a:hover]:underline">
        {children}
      </div>
    </div>
  );
}
