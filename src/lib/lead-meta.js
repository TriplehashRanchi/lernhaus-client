// The steps a lead moves through. Kept apart from lib/leads.js so browser code can use it.
export const LEAD_STATUSES = [
  { key: "NEW", label: "New", cls: "bg-sky-100 text-sky-800", dot: "bg-sky-500" },
  { key: "CONTACTED", label: "Contacted", cls: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
  { key: "NO_ANSWER", label: "No answer", cls: "bg-orange-100 text-orange-800", dot: "bg-orange-500" },
  { key: "FOLLOW_UP", label: "Follow up", cls: "bg-indigo-100 text-indigo-800", dot: "bg-indigo-500" },
  { key: "INTERESTED", label: "Interested", cls: "bg-violet-100 text-violet-800", dot: "bg-violet-500" },
  { key: "PAYMENT_PENDING", label: "Payment pending", cls: "bg-pink-100 text-pink-800", dot: "bg-pink-500" },
  { key: "CONVERTED", label: "Converted", cls: "bg-green-100 text-green-800", dot: "bg-green-500" },
  { key: "LOST", label: "Lost", cls: "bg-slate-200 text-slate-700", dot: "bg-slate-500" },
  { key: "JUNK", label: "Junk", cls: "bg-red-100 text-red-800", dot: "bg-red-500" },
];

export const leadStatus = (key) => LEAD_STATUSES.find((s) => s.key === key) ?? LEAD_STATUSES[0];
