import { Suspense } from "react";

import type { Features } from "@/lib/features";
import { cachedAreasWithDoctors } from "@/lib/seo-links-cached";

import { SiteFooter } from "./site-footer";

async function FooterWithAreas({ features, locale }: { features: Features; locale: string }) {
  const areas = features.website && features.guestBrowsing ? await cachedAreasWithDoctors(locale) : [];
  return <SiteFooter features={features} areas={areas} />;
}

/** The footer streams in with its area links; until they are known the page shows the footer without them. */
export function SiteFooterLoader({ features, locale }: { features: Features; locale: string }) {
  return (
    <Suspense fallback={<SiteFooter features={features} />}>
      <FooterWithAreas features={features} locale={locale} />
    </Suspense>
  );
}
