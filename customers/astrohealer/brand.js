// Astrohealer Prammit: the first white-label academy (https://astrohealerprammit.in).
//
// TO CONFIRM WITH CUSTOMER before going live: legal business name, the Terms and Refund policy text
// (drafted here; their site has no such pages yet), the Privacy policy (adapted from their site's policy
// of 3 December 2026), brand colours (taken from their logo) and social links.
import { privacy, refund, terms } from "./policies.js";

const brand = {
  id: "astrohealer",
  mode: "academy",
  name: "Astrohealer Prammit",
  // No two-part wordmark: the logo picture is used everywhere.
  wordmark: null,
  tagline: "Unlock the celestial wisdom to transform your life with ancient Vedic sciences",
  supportEmail: "astrohealerprammit@gmail.com",
  social: [],
  // The purple of their logo.
  colors: { 50: "#f6f0fb", 100: "#ebdcf7", 500: "#7b2cbf", 600: "#5c0a99", 700: "#4a087c", 900: "#2b044a" },
  assets: {
    icon: "/customers/astrohealer/icon-192.png",
    mark: "/customers/astrohealer/logo.png",
    // Their logo is round, so the "text logo" is the same round picture.
    textLogoLight: "/customers/astrohealer/logo.png",
    textLogoDark: "/customers/astrohealer/logo.png",
    textLogoSize: { width: 256, height: 256 },
    emailLogo: { file: "customers/astrohealer/email-logo.png", width: 64, height: 64 },
  },
  school: { slug: "astrohealer" },
  legal: {
    // TO CONFIRM: their registered business name, if different.
    businessName: "Astrohealer Prammit",
    address: "Office No-416, A Wing, 2nd Floor, Vashi Plaza, Vashi, Navi Mumbai - 400703, Maharashtra, India",
    phone: "+91 9029064413 / +91 8779399755",
    email: "astrohealerprammit@gmail.com",
  },
  policies: { terms, privacy, refund },
  features: [],
};

export default brand;
