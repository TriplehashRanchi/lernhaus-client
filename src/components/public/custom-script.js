import Script from "next/script";
import { parseScripts } from "@/lib/custom-script";

// The creator's tracking scripts for one offer page. Nothing is shown; the scripts run in the buyer's browser.
export function CustomScript({ snippet, id }) {
  return parseScripts(snippet).map((s, i) =>
    s.src ? <Script key={i} id={`${id}-${i}`} src={s.src} strategy="afterInteractive" /> : <Script key={i} id={`${id}-${i}`} strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: s.code }} />
  );
}
