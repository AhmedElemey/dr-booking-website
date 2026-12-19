import { cityLabel } from "@/lib/cities";
import type { PlaceLabels } from "@/lib/places";

import { inputClass, labelClass } from "./ui";

/** City filter select. Renders nothing for single-branch clinics (multiBranch off). */
export function CityField({
  enabled,
  id,
  cities,
  value,
  locale,
  label,
  allLabel,
  className,
  labels,
}: {
  enabled: boolean;
  id: string;
  cities: string[];
  value?: string;
  locale: string;
  label: string;
  allLabel: string;
  className?: string;
  /** The platform's place list, so a city the console added is named in the patient's language. */
  labels?: PlaceLabels;
}) {
  if (!enabled) return null;
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select id={id} name="city" className={inputClass} defaultValue={value ?? ""}>
        <option value="">{allLabel}</option>
        {cities.map((city) => (
          <option key={city} value={city}>
            {cityLabel(city, locale, labels)}
          </option>
        ))}
      </select>
    </div>
  );
}
