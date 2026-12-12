// Which academy this build is. EXPO_PUBLIC_CUSTOMER is set by the EAS build profile; no value means AcademyPilot.
// Colours here follow customers/<id>/brand.js (the website's brand file); change them in both places.
const BRANDS = {
  academypilot: {
    name: "AcademyPilot",
    icon: require("../assets/icon.png"),
    mark: require("../assets/mark.png"),
    splashMark: require("../assets/splash-mark.png"),
    light: {},
    dark: {},
  },
  astrohealer: {
    name: "Astrohealer Prammit",
    icon: require("../brands/astrohealer/icon.png"),
    mark: require("../brands/astrohealer/mark.png"),
    splashMark: require("../brands/astrohealer/splash-mark.png"),
    light: { brand50: "#eef2ff", brand100: "#dbe4ff", brand500: "#1a3fb8", brand600: "#012b97", brand700: "#011f70", panel: "#eef2ff" },
    dark: { brand50: "#101a45", brand100: "#16236a", brand500: "#3b5fd9", brand600: "#2f52cc", brand700: "#8fa8ff" },
  },
};

export const brand = BRANDS[process.env.EXPO_PUBLIC_CUSTOMER] ?? BRANDS.academypilot;
