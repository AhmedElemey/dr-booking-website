const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;

/** Converts Arabic-Indic and Persian digits to ASCII. */
export function toAsciiDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (ch) => {
    const code = ch.charCodeAt(0);
    return String(
      code >= EXTENDED_ARABIC_INDIC_ZERO
        ? code - EXTENDED_ARABIC_INDIC_ZERO
        : code - ARABIC_INDIC_ZERO,
    );
  });
}

/**
 * Normalizes an Egyptian mobile number to E.164 (`01012345678` becomes
 * `+201012345678`). Returns `null` when it is not a valid `+20 1[0125]x` number.
 */
export function normalizeEgyptPhone(input: string): string | null {
  const digits = toAsciiDigits(input).replace(/[\s\-().]/g, "");
  const match = /^(?:\+?20|0)?(1[0125]\d{8})$/.exec(digits);
  return match ? `+20${match[1]}` : null;
}

/**
 * Display form of an E.164 Egyptian number: `+20 101 234 5678` for a mobile, `+20 2 2578 1234` for a
 * Cairo landline, `+20 40 123 4567` for a governorate one. Anything else is returned as it came.
 */
export function formatEgyptPhone(e164: string): string {
  const mobile = /^\+20(1\d{2})(\d{3})(\d{4})$/.exec(e164);
  if (mobile) return `+20 ${mobile[1]} ${mobile[2]} ${mobile[3]}`;
  // Landlines: Cairo and Giza are area 2 with eight digits, Alexandria is 3, the governorates are a
  // two-digit area code (40, 45, 50, 65, ...), all with a seven- or eight-digit subscriber number.
  const cairo = /^\+202(\d{4})(\d{4})$/.exec(e164);
  if (cairo) return `+20 2 ${cairo[1]} ${cairo[2]}`;
  const governorate = /^\+20([3-9]\d)(\d{3})(\d{4})$/.exec(e164);
  if (governorate) return `+20 ${governorate[1]} ${governorate[2]} ${governorate[3]}`;
  const shortArea = /^\+20([3-9])(\d{3})(\d{4})$/.exec(e164);
  if (shortArea) return `+20 ${shortArea[1]} ${shortArea[2]} ${shortArea[3]}`;
  return e164;
}

/** Wraps an LTR token (phone number) in Unicode isolates so it renders intact inside RTL text. */
export function isolateLtr(value: string): string {
  return `⁦${value}⁩`;
}
