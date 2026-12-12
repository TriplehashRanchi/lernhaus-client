import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import { useTheme } from "@/theme";

import { brand } from "@/brand";

const MARK = brand.splashMark; // the arrow (or logo) from the app icon, on its own
const SIZE = 88;

// The opening animation: the orange arrow shoots up from below, overshoots a little and settles, holds a moment, then
// the whole screen fades away to show the app, which loads underneath. Android's own splash screen (a plain
// background in the header colour) shows before it, and the cover is the same colour, like the window behind the app. Calls onDone when it has gone.
export function SplashIntro({ onDone }) {
  const { colors } = useTheme();
  const [arrow] = useState(() => new Animated.Value(0)); // 0 → 1: below and hidden → in place
  const [screen] = useState(() => new Animated.Value(1)); // 1 → 0: the cover fades out

  useEffect(() => {
    const run = Animated.sequence([
      Animated.delay(100),
      Animated.timing(arrow, { toValue: 1, duration: 600, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }),
      Animated.delay(400),
      Animated.timing(screen, { toValue: 0, duration: 300, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    run.start(({ finished }) => finished && onDone());
    return () => run.stop();
  }, [arrow, screen, onDone]);

  const arrowStyle = {
    opacity: arrow.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateY: arrow.interpolate({ inputRange: [0, 1], outputRange: [110, 0] }) },
      { scale: arrow.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) },
    ],
  };

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: colors.card, opacity: screen }]}>
      <Animated.Image source={MARK} resizeMode="contain" style={[{ width: SIZE, height: SIZE }, arrowStyle]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { alignItems: "center", justifyContent: "center", zIndex: 10 },
});
