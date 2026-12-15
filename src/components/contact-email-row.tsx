import { useTranslations } from "next-intl";

/**
 * The contact page's email row. It renders only when a real support address is configured: with none, the
 * page leaves the row out entirely rather than printing an address nobody reads.
 */
export function ContactEmailRow({ email }: { email: string | null }) {
  const t = useTranslations("Contact");
  if (!email) return null;
  return (
    <>
      <dt className="font-medium text-muted">{t("email")}</dt>
      <dd>
        <a href={`mailto:${email}`} dir="ltr" className="font-semibold text-primary hover:underline">
          {email}
        </a>
      </dd>
    </>
  );
}
