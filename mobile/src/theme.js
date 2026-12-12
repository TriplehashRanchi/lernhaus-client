import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { Appearance, StyleSheet, useColorScheme } from "react-native";
import * as SecureStore from "expo-secure-store";
import { brand } from "@/brand";

// The app's colours, light and dark. Light is the website's (src/app/globals.css); the website has no dark look, so
// dark is the same slate and orange family, turned down. Screens read them with useColors() or createStyles(), never
// as fixed hex values, so they change when the student picks another look.
const light = {
  brand50: "#fff2ea", // light orange fills (selected tab, soft buttons)
  brand100: "#fedfcd",
  brand500: "#f56d33",
  brand600: "#f25c1f", // the orange
  brand700: "#d4480f", // orange text on a light orange fill
  onBrand: "#ffffff", // text and icons on the orange

  surface: "#f1f5f9", // the page behind cards
  card: "#ffffff", // cards, sheets, bars
  fill: "#f1f5f9", // quiet grey fills inside a card (chips, round buttons, placeholders)
  fillSoft: "#f8fafc", // the faintest fill (toolbars, striped rows)
  bubble: "#e9edf2", // a comment bubble on the grey page (a step darker than fill)
  panel: "#fff2ea", // the tinted panel behind the leaderboard rows (soft orange; a slate step in dark)

  text: "#0f172a", // headings and main text (slate 900)
  muted: "#1e293b", // body text (slate 800)
  textSoft: "#334155", // slate 700
  textMuted: "#475569", // slate 600
  subtle: "#64748b", // secondary text: times, counts, hints (slate 500)
  faint: "#94a3b8", // placeholders, quiet icons (slate 400)
  line: "#cbd5e1", // field borders, grabbers (slate 300)
  border: "#e2e8f0", // card borders and dividers (slate 200)

  danger: "#dc2626",
  dangerBg: "#fef2f2",
  dangerSoft: "#fee2e2",
  dangerLine: "#fecaca",
  success: "#16a34a",
  successText: "#15803d",
  successBg: "#f0fdf4",
  successSoft: "#dcfce7",
  successLine: "#bbf7d0",
  warning: "#f59e0b",
  warningText: "#b45309",
  warningBg: "#fffbeb",
  warningSoft: "#fff1b8",
  info: "#2563eb",
  infoBg: "#e0f2fe",
  purple: "#7c3aed",

  shadow: "rgba(15, 23, 42, 0.08)", // the colour inside card shadows
  // The one shadow every card uses: two short, faint layers in a cool blue-grey.
  cardShadow: "0px 1px 2px rgba(30, 41, 82, 0.04), 0px 2px 8px rgba(30, 41, 82, 0.04)",
  backdrop: "rgba(15, 23, 42, 0.45)", // behind sheets and popups
};

const dark = {
  brand50: "#3a1d10",
  brand100: "#4a2514",
  brand500: "#f56d33",
  brand600: "#f25c1f",
  brand700: "#fb8a57",
  onBrand: "#ffffff",

  surface: "#0b1220",
  card: "#151e2e",
  fill: "#1e293b",
  fillSoft: "#111a2a",
  bubble: "#1e293b",
  panel: "#1e293b",

  text: "#e2e8f0",
  muted: "#cbd5e1",
  textSoft: "#cbd5e1",
  textMuted: "#a8b5c7",
  subtle: "#94a3b8",
  faint: "#64748b",
  line: "#334155",
  border: "#263246",

  danger: "#ef4444", // strong enough for white text on a red button, and readable as red text
  dangerBg: "#3b1518",
  dangerSoft: "#451a1d",
  dangerLine: "#7f1d1d",
  success: "#4ade80",
  successText: "#4ade80",
  successBg: "#10261a",
  successSoft: "#14321f",
  successLine: "#166534",
  warning: "#f59e0b",
  warningText: "#fbbf24",
  warningBg: "#2d2410",
  warningSoft: "#3d3112",
  info: "#60a5fa",
  infoBg: "#0c2a3d",
  purple: "#a78bfa",

  shadow: "rgba(0, 0, 0, 0.45)",
  // The same short two-layer shadow, just as faint as in light mode.
  cardShadow: "0px 1px 2px rgba(0, 0, 0, 0.04), 0px 2px 8px rgba(0, 0, 0, 0.04)",
  backdrop: "rgba(0, 0, 0, 0.6)",
};

export const palettes = { light: { ...light, ...brand.light }, dark: { ...dark, ...brand.dark } };

// The student's choice: "system" (follow the phone), "light" or "dark"; light until they pick one. Read at start-up before anything is drawn, so
// the app never flashes the wrong look.
const KEY = "ap.appearance";
const readChoice = () => {
  try {
    const v = SecureStore.getItem(KEY);
    return v === "system" || v === "dark" ? v : "light";
  } catch {
    return "light";
  }
};
const apply = (choice) => Appearance.setColorScheme(choice === "system" ? "auto" : choice);
apply(readChoice());

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [choice, setChoiceState] = useState(readChoice);
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const setChoice = useCallback((next) => {
    setChoiceState(next);
    apply(next);
    SecureStore.setItemAsync(KEY, next).catch(() => {});
  }, []);
  const value = useMemo(
    () => ({ scheme, dark: scheme === "dark", colors: palettes[scheme], choice, setChoice }),
    [scheme, choice, setChoice],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// { scheme, dark, colors, choice, setChoice }
export function useTheme() {
  return useContext(ThemeContext) ?? { scheme: "light", dark: false, colors: light, choice: "system", setChoice: () => {} };
}

export const useColors = () => useTheme().colors;

// Styles that use the colours: `const useStyles = createStyles((c) => ({ card: { backgroundColor: c.card } }))` at the
// top level, then `const styles = useStyles()` inside the component. Each look's styles are made once and kept.
export function createStyles(make) {
  const made = {};
  return function useStyles() {
    const { scheme } = useTheme();
    if (!made[scheme]) made[scheme] = StyleSheet.create(make(palettes[scheme]));
    return made[scheme];
  };
}
