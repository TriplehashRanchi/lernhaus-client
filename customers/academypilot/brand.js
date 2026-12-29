// AcademyPilot itself: the marketplace where many creators sell. See customers/README.md.
import { privacy, refund, terms } from "./policies.js";

const brand = {
  id: "academypilot",
  mode: "marketplace",
  name: "AcademyPilot",
  // The name in two parts, for the logo (see src/components/logo.js).
  wordmark: ["academy", "pilot"],
  tagline: "Sell your courses online and get paid directly.",
  // Shown in the footer of account emails. Empty ones are left out.
  supportEmail: "",
  social: [], // [{ label: "Instagram", url: "https://..." }]
  colors: { 50: "#fff2ea", 100: "#fedfcd", 500: "#f56d33", 600: "#f25c1f", 700: "#d4480f", 900: "#6e2006" },
  assets: {
    icon: "/customers/academypilot/icon.svg",
    textLogoLight: "/customers/academypilot/text-logo-for-light-background.png",
    textLogoDark: "/customers/academypilot/text-logo-for-dark-background.png",
    textLogoSize: { width: 1115, height: 213 },
    // Attached to emails; the path is inside public/.
    emailLogo: { file: "customers/academypilot/text-logo-for-light-background.png", width: 167, height: 32 },
  },
  school: null,
  // From triplehash.in/contact.
  legal: {
    businessName: "TripleHash",
    address: "Second floor, Road No. 13E, Om Prakash Nagar, Hatia, Ranchi, Jharkhand, India",
    phone: "+91 7568357351",
    email: "connect@triplehash.in",
  },
  policies: { terms, privacy, refund },
  // WhatsApp (through Engazo, see src/lib/whatsapp.js) is off here: the pages show "coming soon". To switch it on,
  // add "whatsapp" and give this deployment its own partner key.
  // "hashcal": schools connect their HashCal account to manage booking pages and bookings here.
  features: ["hashcal"],
};

export default brand;
