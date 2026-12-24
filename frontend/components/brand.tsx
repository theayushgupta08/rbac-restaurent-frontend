import { BRAND } from "@/lib/brand";

/** A QR code's corner marker with a plate where its centre square would be. */
export function BrandMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="1.75" y="1.75" width="20.5" height="20.5" rx="5.5" fill="none" stroke="currentColor" strokeWidth="3.5" />
      <circle cx="12" cy="12" r="4.75" className="fill-turmeric" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-2xl ${className}`}>
      <BrandMark className="size-6" />
      <span className="display translate-y-0.5">{BRAND.name}</span>
    </span>
  );
}
