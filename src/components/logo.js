import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

// The name as a logo: lower case, the first half dark and the second half in a colour gradient. `tone="light"`
// is for a dark background. The size comes from the text size of `className`.
const FIRST = { dark: "text-slate-800", light: "text-white" };
const SECOND = {
  dark: "from-brand-600 to-amber-500",
  light: "from-amber-200 to-orange-300",
};

export function Logo({ tone = "dark", className }) {
  return (
    <span className={cn("inline-block font-semibold lowercase leading-none tracking-normal", className)} style={{ fontFamily: "var(--font-logo), var(--font-sans)" }}>
      <span className={FIRST[tone]}>{site.wordmark[0]}</span>
      <span className={cn("bg-gradient-to-r bg-clip-text text-transparent", SECOND[tone])}>{site.wordmark[1]}</span>
    </span>
  );
}
