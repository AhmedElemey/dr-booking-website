/**
 * The place line under a clinic's name. The address usually ends with the city already ("12 Tahrir Square, Downtown,
 * Cairo"), so appending the city again read "…, Cairo · Cairo" (QA P-12). The city is shown once, and the governorate
 * is added when it is a different one.
 */
export function placeLine(address: string, city: string, region: string): string {
  const street = address.trim();
  const place = !city || city === region ? city || region : `${city} · ${region}`;
  if (!street) return place;
  if (!city || street.includes(city)) {
    return !region || region === city ? street : `${street} · ${region}`;
  }
  return `${street} · ${place}`;
}
