import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, Modal, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { colors } from "@/theme";

// The "More" sheet that slides up from the bottom when the Menu tab is tapped: the other student pages as tiles, and
// Log out. Tapping outside it, or the phone's back button, closes it.
export function MoreSheet({ open, onClose, items, onSignOut }) {
  const insets = useSafeAreaInsets();
  const t = useRef(new Animated.Value(0)).current; // 0 = hidden, 1 = shown
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      Animated.timing(t, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else if (mounted) {
      Animated.timing(t, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => finished && setMounted(false));
    }
  }, [open, mounted, t]);

  const pick = (fn) => () => {
    onClose();
    fn();
  };

  const logout = () =>
    Alert.alert("Log out?", "You will need a new code from your email to sign in again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: onSignOut },
    ]);

  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: t }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          { paddingBottom: insets.bottom + 16, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }] },
        ]}
      >
        <View style={styles.handle} />
        <Text style={styles.title}>More</Text>

        <View style={styles.grid}>
          {items.map((item) => (
            <Pressable key={item.label} onPress={pick(item.onPress)} style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}>
              <View style={styles.tileIcon}>
                <Ionicons name={item.icon} size={26} color={colors.brand600} />
              </View>
              <Text style={styles.tileLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable onPress={pick(logout)} style={({ pressed }) => [styles.logout, pressed && { opacity: 0.7 }]}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(15,23,42,0.45)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 14 },
  title: { fontSize: 20, fontWeight: "700", color: colors.text, marginBottom: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 18 },
  tile: { width: "33.33%", alignItems: "center", gap: 8 },
  tileIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  tileLabel: { fontSize: 13, fontWeight: "600", color: colors.text },
  logout: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 24, height: 50, borderRadius: 12, backgroundColor: "#fef2f2" },
  logoutText: { fontSize: 15, fontWeight: "600", color: colors.danger },
});
