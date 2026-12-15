import { useTranslations } from "next-intl";

import { hasStoreLink, type StoreLinks } from "@/lib/store-links";

import { container } from "./ui";

/**
 * "Take {brand} with you", shown only when at least one store link exists. Each store gets its own
 * button, so one published store is enough to make the block useful, and both are real links that
 * open the store in a new tab.
 */
export function AppBlock({ links }: { links: StoreLinks }) {
  const t = useTranslations("Home");
  const footer = useTranslations("Footer");
  if (!hasStoreLink(links)) return null;

  const stores = [
    links.appStore ? { href: links.appStore, label: footer("appStore") } : null,
    links.playStore ? { href: links.playStore, label: footer("googlePlay") } : null,
  ].filter((store): store is { href: string; label: string } => store !== null);

  return (
    <section className={`${container} pb-4`}>
      <div className="grid items-center gap-6 rounded-3xl bg-primary p-8 text-primary-foreground md:grid-cols-[1fr_auto] md:p-12">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">{t("appTitle")}</h2>
          <p className="max-w-xl opacity-90">{t("appText")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {stores.map((store) => (
            <a
              key={store.href}
              href={store.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-xl bg-night px-5 text-sm font-semibold text-night-foreground hover:opacity-90"
            >
              {store.label}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
