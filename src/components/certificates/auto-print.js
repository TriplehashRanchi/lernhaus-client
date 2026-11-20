"use client";

import { useEffect } from "react";

// Opens the print dialog (Save as PDF) once the certificate has painted. Used by "?download=1".
export function AutoPrint() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, []);
  return null;
}
