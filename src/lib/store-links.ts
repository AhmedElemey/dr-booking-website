import { safeNavigationUrl } from "./safe-url";

export type StoreLinks = {
  appStore: string | null;
  playStore: string | null;
};

/**
 * Where the App Store and Google Play buttons point. Both stay empty until a build sets
 * NEXT_PUBLIC_APP_STORE_URL or NEXT_PUBLIC_PLAY_STORE_URL: the app is not on the stores yet, and a
 * button that goes nowhere is worse than no button. A value that is not a safe https URL is ignored.
 */
export function storeLinks(): StoreLinks {
  return {
    appStore: safeNavigationUrl(process.env.NEXT_PUBLIC_APP_STORE_URL),
    playStore: safeNavigationUrl(process.env.NEXT_PUBLIC_PLAY_STORE_URL),
  };
}

/** True when at least one store has a real link, so the block is worth showing at all. */
export function hasStoreLink(links: StoreLinks): boolean {
  return Boolean(links.appStore || links.playStore);
}
