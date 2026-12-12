// Per-customer app identity. app.json is the AcademyPilot base; a build with EXPO_PUBLIC_CUSTOMER set (an EAS profile
// does this) swaps the name, ids and pictures. Colours and in-app pictures come from src/brand.js.
const CUSTOMERS = {
  astrohealer: {
    name: "Astrohealer Prammit",
    scheme: "astrohealer",
    package: "in.triplehash.astrohealer",
    icon: "./brands/astrohealer/icon.png",
    adaptiveForeground: "./brands/astrohealer/adaptive-foreground.png",
    adaptiveBackground: "#ffffff",
  },
};

module.exports = ({ config }) => {
  const c = CUSTOMERS[process.env.EXPO_PUBLIC_CUSTOMER];
  if (!c) return config;
  return {
    ...config,
    name: c.name,
    scheme: c.scheme,
    icon: c.icon,
    ios: { ...config.ios, bundleIdentifier: c.package },
    android: {
      ...config.android,
      package: c.package,
      adaptiveIcon: { backgroundColor: c.adaptiveBackground, foregroundImage: c.adaptiveForeground },
    },
    plugins: config.plugins.map((p) =>
      Array.isArray(p) && p[0] === "expo-image-picker"
        ? [p[0], { ...p[1], photosPermission: `${c.name} lets you choose photos to send in messages to your school.` }]
        : p,
    ),
  };
};
