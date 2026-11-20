"use client";

import { Download } from "lucide-react";

// "Save as PDF" is the browser's own print dialog; the page's print style shows only the certificate.
export function PrintButton({ className = "" }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-base font-semibold text-white hover:bg-brand-700 ${className}`}
    >
      <Download className="h-5 w-5" aria-hidden /> Download PDF
    </button>
  );
}
