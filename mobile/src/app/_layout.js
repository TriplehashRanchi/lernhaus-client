import { useCallback, useEffect, useState } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from "@expo-google-fonts/inter";
import {
  useFonts as useJakarta,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider, useTheme } from "@/theme";
import { SplashIntro } from "@/components/SplashIntro";

// The splash screen stays up until the font is ready, so text never flashes in a different font.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  const [jakartaLoaded, jakartaError] = useJakarta({ PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });
  const ready = (loaded || error) && (jakartaLoaded || jakartaError); // if the font fails to load, the app still opens with the phone's font

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <ThemeProvider>
      <SafeAreaProvider>
        {/* Moves the typing boxes above the keyboard the same way every time (Android no longer resizes the screen). */}
        <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
          <AuthProvider>
            <Screens />
          </AuthProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}

// The status bar, the window behind the app and every page follow the light or dark look.
function Screens() {
  const { dark, colors } = useTheme();
  // The window behind the app is the header colour: after a reload Android can leave the app a status-bar height lower
  // for a while, and the strip it shows above the header then matches the header instead of being a grey band.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.card).catch(() => {});
  }, [colors.card]);
  // The animated logo, once, when the app opens; the app loads underneath it.
  const [intro, setIntro] = useState(true);
  const introDone = useCallback(() => setIntro(false), []);
  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
      {intro ? <SplashIntro onDone={introDone} /> : null}
    </>
  );
}
