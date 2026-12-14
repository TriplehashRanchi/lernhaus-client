import Image from "next/image";
import { LogoMark } from "@/components/logo-mark";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

// The logo: the mark, then the name in lower case, the first half dark and the second half in a colour gradient. `tone="light"`
// is for a dark background. The size comes from the text size of `className`.
const FIRST = { dark: "text-slate-800", light: "text-white" };
const SECOND = {
  dark: "from-brand-600 to-amber-500",
  light: "from-amber-200 to-orange-300",
};

export function Logo({ tone = "dark", mark = true, className }) {
  // A customer without a two-part name shows its own logo picture, sized to the text.
  if (!site.wordmark) return <TextLogo tone={tone} className={cn("inline-block h-[1.6em]", className)} />;
  return (
    <span className={cn("inline-flex items-center gap-[0.35em] align-middle font-semibold lowercase leading-none tracking-normal", className)} style={{ fontFamily: "var(--font-logo), var(--font-sans)" }}>
      {mark && <LogoMark className="h-[1.35em] w-[1.35em] shrink-0" />}
      <span>
        <span className={FIRST[tone]}>{site.wordmark[0]}</span>
        <span className={cn("bg-gradient-to-r bg-clip-text text-transparent", SECOND[tone])}>{site.wordmark[1]}</span>
      </span>
    </span>
  );
}

// The text-only logo, as the picture in the customer's folder (public/customers/<id>/): the navbars use this one. Set the height in `className`.
export function TextLogo({ tone = "dark", className }) {
  return <Image src={tone === "light" ? site.assets.textLogoDark : site.assets.textLogoLight} alt={site.name} width={site.assets.textLogoSize.width} height={site.assets.textLogoSize.height} sizes="300px" priority className={cn("w-auto object-contain", className, site.assets.tallTextLogo && "h-16 sm:h-16")} />;
}
