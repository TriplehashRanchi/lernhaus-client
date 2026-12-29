import { useEffect, useRef } from "react";
import { Animated, Easing, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Text } from "@/components/Text";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { brand } from "@/brand";
import { createStyles, palettes, useColors } from "@/theme";

const mix = (t, from, to) => t.interpolate({ inputRange: [0, 1], outputRange: [from, to] });

// The frame of the sign-in screens: an orange header with the app badge, and a rounded white sheet for the form.
// While the keyboard is open the header shrinks smoothly to a slim bar, so the form has room.
export function AuthShell({ title, subtitle, onBack, children, footer }) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  // The window behind the app is orange here, like the top of the gradient: after a reload Android can leave the app a
  // status-bar height lower for a while, and the strip above then matches the orange. Back to the header colour after.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palettes.light.brand500).catch(() => {});
    return () => {
      SystemUI.setBackgroundColorAsync(colors.card).catch(() => {});
    };
  }, [colors.card]);
  const t = useRef(new Animated.Value(0)).current; // 0 = full header, 1 = slim header

  useEffect(() => {
    const ios = Platform.OS === "ios";
    const go = (to) => (event) =>
      Animated.timing(t, { toValue: to, duration: ios ? event?.duration || 250 : 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    const a = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", go(1));
    const b = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", go(0));
    // Coming from the sign-in screen the keyboard is already open, so no "show" event comes: shrink at once, and look
    // again a moment later in case the keyboard was just closing and opening again.
    if (Keyboard.isVisible()) go(1)();
    const again = setTimeout(() => Keyboard.isVisible() && go(1)(), 400);
    return () => {
      a.remove();
      b.remove();
      clearTimeout(again);
    };
  }, [t]);

  const size = mix(t, 100, 52);
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <LinearGradient colors={[palettes.light.brand500, palettes.light.brand700]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* A big, cropped copy of the app icon arrow behind the header, a little lighter than the orange. */}
      <View pointerEvents="none" style={styles.watermark}>
        <Image source={brand.mark} style={{ width: 340, height: 340, opacity: 0.14 }} contentFit="contain" />
      </View>

      <Animated.View style={[styles.hero, { paddingTop: mix(t, insets.top + 64, insets.top + 14), paddingBottom: mix(t, 84, 22) }]}>
        {onBack ? (
          <Pressable onPress={onBack} style={[styles.back, { top: insets.top + 12 }]} hitSlop={10} accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={22} color={colors.onBrand} />
          </Pressable>
        ) : null}
        <Animated.View style={[styles.badge, { width: size, height: size, borderRadius: mix(t, 21, 12), padding: mix(t, 7, 4) }]}>
          <Animated.View style={{ flex: 1, borderRadius: mix(t, 14, 8), overflow: "hidden" }}>
            <Image source={brand.icon} style={[StyleSheet.absoluteFill, { transform: [{ scale: 1.3 }] }]} contentFit="cover" />
          </Animated.View>
        </Animated.View>
        {/* Two sizes of the name that cross-fade, so the text is never squeezed or clipped. */}
        <Animated.View style={{ alignSelf: "stretch", marginTop: mix(t, 18, 8), height: mix(t, 46, 30) }}>
          <Animated.View style={[styles.brandWrap, { opacity: t.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: "clamp" }) }]}>
            <Text family="jakarta" style={styles.brand} numberOfLines={1} adjustsFontSizeToFit>{brand.wordmark ?? brand.name}</Text>
          </Animated.View>
          <Animated.View
            style={[styles.brandWrap, { opacity: t.interpolate({ inputRange: [0.5, 1], outputRange: [0, 1], extrapolate: "clamp" }), transform: [{ translateY: -25 }] }]}
          >
            <Text family="jakarta" style={styles.brandSmall} numberOfLines={1} adjustsFontSizeToFit>{brand.wordmark ?? brand.name}</Text>
          </Animated.View>
        </Animated.View>
      </Animated.View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          style={styles.sheet}
          contentContainerStyle={[styles.sheetContent, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Text family="jakarta" style={styles.title}>{title}</Text>
          {subtitle ? <Text family="jakarta" style={styles.subtitle}>{subtitle}</Text> : null}
          {children}
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  root: { flex: 1, backgroundColor: palettes.light.brand700 },
  watermark: { position: "absolute", right: -55, top: 40 },
  hero: { alignItems: "center" },
  back: { position: "absolute", left: 14, width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center", zIndex: 2 },
  badge: { backgroundColor: "#fff" },
  brandWrap: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  brandSmall: { color: colors.onBrand, fontSize: 19, lineHeight: 26, fontWeight: "800", letterSpacing: 0.3 },
  brand: { color: colors.onBrand, fontSize: 30, lineHeight: 42, fontWeight: "800", letterSpacing: 0.3 },
  sheet: { flex: 1, backgroundColor: colors.card, borderTopLeftRadius: 32, borderTopRightRadius: 32 },
  sheetContent: { padding: 28, paddingTop: 32, flexGrow: 1 },
  footer: { flex: 1, justifyContent: "flex-end", paddingTop: 28 },
  title: { fontSize: 26, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 15, color: colors.muted, marginTop: 8, lineHeight: 22 },
}));
