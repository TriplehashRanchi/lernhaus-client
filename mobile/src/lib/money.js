// Paise to "₹1,499" (or "₹1,499.50" when there are paise), like the website's formatInr.
export function rupees(paise) {
  const r = (paise ?? 0) / 100;
  return `₹${r.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 })}`;
}
