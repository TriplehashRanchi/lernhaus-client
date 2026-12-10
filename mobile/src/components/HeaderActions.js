import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Modal, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme";

const initials = (name) =>
  (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

function Face({ user, size }) {
  if (user?.avatarUrl) return <Image source={{ uri: user.avatarUrl }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brand100 }} contentFit="cover" />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size * 0.36, fontWeight: "600", color: colors.brand700 }}>{initials(user?.name || user?.email)}</Text>
    </View>
  );
}

// A small card that drops down under the top-right buttons.
function Dropdown({ open, onClose, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.dropdown, { top: insets.top + 62 }]}>{children}</View>
    </Modal>
  );
}

// The buttons at the right of a main page's top bar, like the website's student bar: notifications and the account
// (picture, name, e-mail and Log out).
export function HeaderActions() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(null); // "bell" | "account" | null
  const router = useRouter();
  // Light or dark, remembered on the phone. The dark colours themselves are not built yet: for now this only switches
  // the icon.
  const [dark, setDark] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem("ap.theme").then((v) => setDark(v === "dark"));
  }, []);
  const toggleTheme = () =>
    setDark((d) => {
      AsyncStorage.setItem("ap.theme", d ? "light" : "dark");
      return !d;
    });
  const close = () => setOpen(null);

  function logOut() {
    close();
    Alert.alert("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: signOut },
    ]);
  }

  return (
    <View style={styles.row}>
      <Pressable onPress={toggleTheme} style={styles.round} hitSlop={4} accessibilityLabel={dark ? "Switch to light mode" : "Switch to dark mode"}>
        <Ionicons name={dark ? "sunny-outline" : "moon-outline"} size={20} color="#334155" />
      </Pressable>
      <Pressable onPress={() => setOpen("bell")} style={styles.round} hitSlop={4} accessibilityLabel="Notifications">
        <Ionicons name="notifications-outline" size={21} color="#334155" />
      </Pressable>
      <Pressable onPress={() => setOpen("account")} hitSlop={4} accessibilityLabel="Account menu">
        <Face user={user} size={38} />
      </Pressable>

      <Dropdown open={open === "bell"} onClose={close}>
        <Text style={styles.label}>Notifications</Text>
        <Text style={styles.muted}>You&apos;re all caught up. New lessons and updates will show up here.</Text>
      </Dropdown>

      <Dropdown open={open === "account"} onClose={close}>
        <View style={styles.me}>
          <Face user={user} size={40} />
          <View style={{ flex: 1 }}>
            {user?.name ? (
              <Text style={styles.name} numberOfLines={1}>
                {user.name}
              </Text>
            ) : null}
            <Text style={styles.email} numberOfLines={1}>
              {user?.email}
            </Text>
          </View>
        </View>
        <View style={styles.divider} />
        <Pressable
          onPress={() => {
            close();
            router.push("/account");
          }}
          style={({ pressed }) => [styles.item, pressed && { backgroundColor: "#f1f5f9" }]}
          accessibilityRole="button"
        >
          <View style={styles.itemIcon}>
            <Ionicons name="person-circle-outline" size={18} color="#475569" />
          </View>
          <Text style={styles.itemText}>My account</Text>
        </Pressable>
        <Pressable onPress={logOut} style={({ pressed }) => [styles.logout, pressed && { backgroundColor: "#fee2e2" }]} accessibilityRole="button">
          <View style={styles.logoutIcon}>
            <Ionicons name="log-out-outline" size={17} color={colors.danger} />
          </View>
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </Dropdown>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" },
  dropdown: { position: "absolute", right: 12, width: 240, backgroundColor: "#fff", borderRadius: 8, padding: 8, boxShadow: "0px 8px 24px rgba(15, 23, 42, 0.12)" },
  label: { paddingHorizontal: 6, paddingTop: 4, fontSize: 12, fontWeight: "600", letterSpacing: 0.5, textTransform: "uppercase", color: "#64748b" },
  muted: { paddingHorizontal: 6, paddingTop: 8, paddingBottom: 8, fontSize: 14, lineHeight: 20, color: "#64748b" },
  me: { flexDirection: "row", alignItems: "center", gap: 10, padding: 4 },
  name: { fontSize: 15, fontWeight: "600", color: colors.text },
  email: { fontSize: 12.5, color: "#64748b", marginTop: 1 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  item: { flexDirection: "row", alignItems: "center", gap: 10, padding: 6, borderRadius: 6, marginBottom: 6 },
  itemIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" },
  itemText: { fontSize: 14, fontWeight: "600", color: "#334155" },
  logout: { flexDirection: "row", alignItems: "center", gap: 10, padding: 6, borderRadius: 6, backgroundColor: "#fef2f2" },
  logoutIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#fee2e2", alignItems: "center", justifyContent: "center" },
  logoutText: { fontSize: 14, fontWeight: "600", color: colors.danger },
});
