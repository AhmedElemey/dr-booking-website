import Image from "next/image";
import { useLocale } from "next-intl";

import { logoPublicPath } from "@/lib/clinic-config";

/**
 * `auto` follows the colour scheme; `dark` is a surface that stays dark in both, such as the night footer.
 */
type Surface = "auto" | "dark";

/** Intrinsic size of the artwork, so the browser reserves the right box before the file loads. */
const SIZE = {
  latin: { width: 1778, height: 380 },
  arabic: { width: 2164, height: 380 },
} as const;

/**
 * The Dr booking lockup: the Latin wordmark on the English site and the Arabic one on the Arabic
 * site, in the on-light or on-dark artwork for the surface behind it. It replaces the old
 * mark-plus-clinic-name pair, which would have read the name twice.
 *
 * `compactMark` swaps it for the mark alone below `sm`, where a phone header has no room for the
 * wordmark beside its own buttons.
 */
export function BrandLockup({
  surface = "auto",
  alt = "",
  className = "h-8 w-auto",
  compactMark = false,
}: {
  surface?: Surface;
  alt?: string;
  className?: string;
  compactMark?: boolean;
}) {
  const locale = useLocale();
  const language = locale === "ar" ? "arabic" : "latin";
  const { width, height } = SIZE[language];
  const src = (scheme: "onlight" | "ondark") => `/branding/lockup-${language}-${scheme}.svg`;

  const lockup = (
    <span className={compactMark ? "hidden sm:contents" : "contents"}>
      <Image
        src={src("onlight")}
        alt={compactMark ? "" : alt}
        aria-hidden={compactMark ? "true" : undefined}
        width={width}
        height={height}
        unoptimized
        className={`${className} dark:hidden`}
      />
      <Image
        src={src("ondark")}
        alt=""
        aria-hidden="true"
        width={width}
        height={height}
        unoptimized
        className={`hidden ${className} dark:block`}
      />
    </span>
  );

  if (!compactMark) {
    return surface === "dark" ? (
      <Image src={src("ondark")} alt={alt} width={width} height={height} unoptimized className={className} />
    ) : (
      lockup
    );
  }

  return (
    <>
      <Image
        src={logoPublicPath()}
        alt={alt}
        width={32}
        height={32}
        unoptimized
        className="size-8 sm:hidden"
      />
      {lockup}
    </>
  );
}
