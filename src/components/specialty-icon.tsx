import type { ReactNode } from "react";

/**
 * The icon a specialty chip shows. The map is keyed by the specialty id the API returns, and anything not in it —
 * including every specialty added after this file was written — gets the generic doctor icon, so a new specialty
 * needs no code change to show up with an icon.
 *
 * The dental branches share one tooth, because they are one family for the patient looking at the chips.
 */
const ICONS: Record<string, ReactNode> = {
  // Dental: general dentistry, orthodontics, pediatric dentistry, endodontics, cosmetic dentistry, oral surgery.
  "a1000000-0000-0000-0000-000000000001": <Tooth />,
  "a1000000-0000-0000-0000-000000000002": <Tooth />,
  "a1000000-0000-0000-0000-000000000003": <Tooth />,
  "a1000000-0000-0000-0000-000000000004": <Tooth />,
  "a1000000-0000-0000-0000-000000000005": <Tooth />,
  "a1000000-0000-0000-0000-000000000006": <Tooth />,
  "a1000000-0000-0000-0000-000000000101": <Stethoscope />, // Internal medicine
  "a1000000-0000-0000-0000-000000000102": <Child />, // Pediatrics
  "a1000000-0000-0000-0000-000000000103": <Droplet />, // Dermatology
  "a1000000-0000-0000-0000-000000000104": <Pregnant />, // Obstetrics and gynecology
  "a1000000-0000-0000-0000-000000000105": <Bone />, // Orthopedics
  "a1000000-0000-0000-0000-000000000106": <Ear />, // Ear, nose and throat
  "a1000000-0000-0000-0000-000000000107": <Eye />, // Ophthalmology
  "a1000000-0000-0000-0000-000000000108": <Heart />, // Cardiology
  "a1000000-0000-0000-0000-000000000109": <Brain />, // Psychiatry
  "a1000000-0000-0000-0000-000000000110": <Kidney />, // Urology
};

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" {...stroke}>
      {children}
    </svg>
  );
}

function Tooth() {
  return <Svg><path d="M8 3c-1.6 0-3 1.4-3 3.2 0 2.6 1 3.4 1.4 6.4.2 1.9.4 5.4 1.9 5.4 1.3 0 1.2-3.4 2.7-3.4s1.4 3.4 2.7 3.4c1.5 0 1.7-3.5 1.9-5.4C15.9 9.6 17 8.8 17 6.2 17 4.4 15.6 3 14 3c-1.2 0-1.6.6-2 .6S9.2 3 8 3Z" /></Svg>;
}
function Stethoscope() {
  return <Svg><path d="M6 4v5a4 4 0 0 0 8 0V4" /><path d="M10 13v3a4 4 0 0 0 8 0v-2" /><circle cx="18" cy="11" r="2" /></Svg>;
}
function Child() {
  return <Svg><circle cx="12" cy="8" r="3.2" /><path d="M6 20c.8-3.4 3.1-5.2 6-5.2s5.2 1.8 6 5.2" /></Svg>;
}
function Droplet() {
  return <Svg><path d="M12 3.5s5 5.4 5 9a5 5 0 0 1-10 0c0-3.6 5-9 5-9Z" /></Svg>;
}
function Pregnant() {
  return <Svg><circle cx="11" cy="6" r="2.6" /><path d="M10 9c-1.2 0-2 .8-2 2v4h1v5" /><path d="M10 9c2.4 0 4.6 1.8 4.6 4.2 0 2-1.4 3.4-3.2 3.8" /></Svg>;
}
function Bone() {
  return <Svg><path d="M7 7a2.2 2.2 0 1 0-2 3l6 6a2.2 2.2 0 1 0 3-2 2.2 2.2 0 1 0-2-3Z" /><path d="M13 17l4-4" /></Svg>;
}
function Ear() {
  return <Svg><path d="M8 9a4 4 0 1 1 8 0c0 2.6-3 3-3 5.6a2.4 2.4 0 0 1-4.8 0" /><path d="M12 9a1.6 1.6 0 0 1 1.6 1.6" /></Svg>;
}
function Eye() {
  return <Svg><path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></Svg>;
}
function Heart() {
  return <Svg><path d="M12 19.5S4.5 15 4.5 9.8A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7.5 1.8c0 5.2-7.5 9.7-7.5 9.7Z" /></Svg>;
}
function Brain() {
  return <Svg><path d="M9 5a2.6 2.6 0 0 0-2.6 2.6A2.6 2.6 0 0 0 5 10a2.6 2.6 0 0 0 1.4 2.3A2.6 2.6 0 0 0 9 16h1V5Z" /><path d="M15 5a2.6 2.6 0 0 1 2.6 2.6A2.6 2.6 0 0 1 19 10a2.6 2.6 0 0 1-1.4 2.3A2.6 2.6 0 0 1 15 16h-1V5Z" /></Svg>;
}
function Kidney() {
  return <Svg><path d="M9 4.5c2.6 0 3 2.6 3 5s-.4 5-3 5-4-1.8-4-4.6S6.4 4.5 9 4.5Z" /><path d="M15 19.5c-2.6 0-3-2.6-3-5s.4-5 3-5 4 1.8 4 4.6-1.4 5.4-4 5.4Z" /></Svg>;
}
function Generic() {
  return <Svg><circle cx="12" cy="7" r="3" /><path d="M5 20c.9-4 3.6-6 7-6s6.1 2 7 6" /></Svg>;
}

export function SpecialtyIcon({ id }: { id: string }) {
  return <>{ICONS[id] ?? <Generic />}</>;
}

export const hasSpecialtyIcon = (id: string) => id in ICONS;
