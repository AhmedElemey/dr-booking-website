import { useTranslations } from "next-intl";

import { formatEgyptPhone, isolateLtr } from "@/lib/phone";

import { btnPrimary } from "@/components/ui";

/**
 * The clinic's call button. The number is shown in its display form and isolated left-to-right: in an Arabic page the
 * "+" of "+20225781234" was laid out at the end of the run, so the button read "20225781234+" (QA P-13). The link
 * itself keeps the raw number.
 */
export function ClinicCallButton({ phone }: { phone: string }) {
  const t = useTranslations("Clinics");
  return (
    <a className={`${btnPrimary} w-fit`} href={`tel:${phone}`}>
      {t.rich("call", {
        phone: isolateLtr(formatEgyptPhone(phone)),
        bdi: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
      })}
    </a>
  );
}
