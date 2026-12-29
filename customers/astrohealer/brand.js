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
  // The deep blue of their logo (#012b97), with its gold and yellow left for the picture itself.
  colors: { 50: "#eef2ff", 100: "#dbe4ff", 500: "#1a3fb8", 600: "#012b97", 700: "#011f70", 900: "#010f3a" },
  assets: {
    icon: "/customers/astrohealer/icon-192.png",
    mark: "/customers/astrohealer/logo.png",
    // The round logo and the name as one wide picture, for the navbars. The logo alone is the mark and icon.
    textLogoLight: "/customers/astrohealer/text-logo-for-light-background.png",
    textLogoDark: "/customers/astrohealer/text-logo-for-dark-background.png",
    textLogoSize: { width: 2796, height: 640 },
    // The round logo needs more height than a name alone to be seen.
    tallTextLogo: true,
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
  // plunk-email: sends email through our Plunk (see src/lib/email.js).
  // whatsapp: WhatsApp through Engazo, with this customer's own partner key (see src/lib/whatsapp.js).
  // hashcal: the school connects its HashCal account to manage booking pages and bookings (see src/lib/hashcal.js).
  features: ["plunk-email", "whatsapp", "hashcal"],
};

export default brand;
