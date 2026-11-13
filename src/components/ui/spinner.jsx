import { cn } from "@/lib/utils";

// A ring of dots that fade in turn (see .spinner-dots in globals.css). It takes its colour
// from the text colour, so use a text-* class to change it. Default is the brand indigo.
const DOTS = 10;

export function Spinner({ size = 40, label = "Loading", className }) {
  const dot = Math.max(3, Math.round(size / 8));
  return (
    <span
      role="status"
      className={cn("spinner-dots text-brand-600", className)}
      style={{ "--s": `${size}px`, "--d": `${dot}px` }}
    >
      {label ? <span className="sr-only">{label}</span> : null}
      {Array.from({ length: DOTS }, (_, i) => (
        <i key={i} aria-hidden style={{ "--i": i }} />
      ))}
    </span>
  );
}

// Centred in the content area of a dashboard page.
export function PageSpinner({ label = "Loading" }) {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center" aria-busy="true">
      <Spinner size={72} label={label} />
    </div>
  );
}

// Centred on the whole screen, for pages without the dashboard frame (the editors).
export function FullPageSpinner({ label = "Loading" }) {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background" aria-busy="true">
      <Spinner size={72} label={label} />
    </div>
  );
}
