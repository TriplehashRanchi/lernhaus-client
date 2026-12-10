import { useId } from "react";
import { site } from "@/lib/site";

// The AcademyPilot mark: a folded arrow pointing up (an "A", and a plane taking off) on an orange square.
// The same drawing is the browser tab icon (public/customers/academypilot/icon.svg): change both together.
// A customer with its own square mark (assets.mark in customers/<id>/brand.js) shows that picture instead.
export function LogoMark({ className }) {
  const gradient = useId();
  // eslint-disable-next-line @next/next/no-img-element
  if (site.assets.mark) return <img src={site.assets.mark} alt="" aria-hidden="true" className={className} />;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8a1f" />
          <stop offset="1" stopColor="#d9430b" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradient})`} />
      <path d="M32 11 L52 51 L32 42 Z" fill="#fff" />
      <path d="M32 11 L12 51 L32 42 Z" fill="#fff" fillOpacity="0.72" />
    </svg>
  );
}
