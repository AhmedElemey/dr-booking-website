import Image from "next/image";
import { useLocale } from "next-intl";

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
 */
export function BrandLockup({
  surface = "auto",
  alt = "",
  className = "h-8 w-auto",
}: {
  surface?: Surface;
  alt?: string;
  className?: string;
}) {
  const locale = useLocale();
  const language = locale === "ar" ? "arabic" : "latin";
  const { width, height } = SIZE[language];
  const src = (scheme: "onlight" | "ondark") => `/branding/lockup-${language}-${scheme}.svg`;

  if (surface === "dark") {
    return (
      <Image src={src("ondark")} alt={alt} width={width} height={height} unoptimized className={className} />
    );
  }

  return (
    <>
      <Image
        src={src("onlight")}
        alt={alt}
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
    </>
  );
}
