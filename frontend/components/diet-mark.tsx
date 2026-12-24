import { DIET_LABEL } from "@/lib/format";
import type { Diet } from "@/lib/types";

/** The square-and-dot marks printed on Indian menus and packaging. */
export function DietMark({ diet }: { diet: Diet | null }) {
  if (!diet) return null;
  const color = { VEG: "#0b7a3b", VEGAN: "#0b7a3b", EGG: "#c98a00", NON_VEG: "#a3341f" }[diet];
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" role="img" aria-label={DIET_LABEL[diet]}>
      <rect x="1" y="1" width="14" height="14" rx="2" fill="#fff" stroke={color} strokeWidth="1.75" />
      {diet === "NON_VEG" ? (
        <path d="M8 4.2 12 11.4H4Z" fill={color} />
      ) : diet === "VEGAN" ? (
        <path d="M4.5 5 8 11.5 11.5 5" fill="none" stroke={color} strokeWidth="2" />
      ) : (
        <circle cx="8" cy="8" r="3.4" fill={color} />
      )}
    </svg>
  );
}
