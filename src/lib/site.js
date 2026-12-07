// Central place for product copy that will change (name, price, links).
export const site = {
  name: "AcademyPilot",
  // The name in two parts, for the logo (see src/components/logo.js).
  wordmark: ["academy", "pilot"],
  tagline: "Sell your courses online and get paid directly.",
  // Shown in the footer of account emails. Empty ones are left out.
  supportEmail: "",
  social: [], // [{ label: "Instagram", url: "https://..." }]
  // PLACEHOLDER: final creator subscription price is still an open question.
  price: { amount: "₹499", period: "month", isPlaceholder: true },
};
