import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { useModeration } from "@/components/community/ReportSheet";
import { useAuth } from "@/lib/auth";
import { createStyles, useColors, useTheme } from "@/theme";

const initials = (name) =>
  (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

function Face({ user, size }) {
  const colors = useColors();
  if (user?.avatarUrl) return <Image source={{ uri: user.avatarUrl }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brand100 }} contentFit="cover" />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: size * 0.36, fontWeight: "600", color: colors.brand700 }}>{initials(user?.name || user?.email)}</Text>
    </View>
  );
}

// A small card that drops down under the top-right buttons.
function Dropdown({ open, onClose, children }) {
  const styles = useStyles();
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
  const colors = useColors();
  const styles = useStyles();
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(null); // "bell" | "account" | null
  const router = useRouter();
  // Light or dark: switches the whole app and is remembered (the Appearance setting in the menu can also follow the
  // phone).
  const { dark, setChoice } = useTheme();
  const toggleTheme = () => setChoice(dark ? "light" : "dark");
  const close = () => setOpen(null);

  const mod = useModeration();
  function logOut() {
    close();
    mod.confirm({
      title: "Log out?",
      message: "You will need a new code from your email to sign in again.",
      icon: "log-out-outline",
      action: "Log out",
      onConfirm: signOut,
    });
  }

  return (
    <View style={styles.row}>
      <Pressable onPress={toggleTheme} style={styles.round} hitSlop={4} accessibilityLabel={dark ? "Switch to light mode" : "Switch to dark mode"}>
        <Ionicons name={dark ? "sunny-outline" : "moon-outline"} size={20} color={colors.textSoft} />
      </Pressable>
      {/* BELL OFF (it has no real notifications yet):
      <Pressable onPress={() => setOpen("bell")} style={styles.round} hitSlop={4} accessibilityLabel="Notifications">
        <Ionicons name="notifications-outline" size={21} color={colors.textSoft} />
      </Pressable>
      */}
      <Pressable onPress={() => setOpen("account")} hitSlop={4} accessibilityLabel="Account menu">
        <Face user={user} size={38} />
      </Pressable>

      {/* BELL OFF:
      <Dropdown open={open === "bell"} onClose={close}>
        <Text style={styles.label}>Notifications</Text>
        <Text style={styles.muted}>You&apos;re all caught up. New lessons and updates will show up here.</Text>
      </Dropdown>
      */}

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
          style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.fill }]}
          accessibilityRole="button"
        >
          <View style={styles.itemIcon}>
            <Ionicons name="person-circle-outline" size={18} color={colors.textMuted} />
          </View>
          <Text style={styles.itemText}>My account</Text>
        </Pressable>
        <Pressable onPress={logOut} style={({ pressed }) => [styles.logout, pressed && { backgroundColor: colors.dangerSoft }]} accessibilityRole="button">
          <View style={styles.logoutIcon}>
            <Ionicons name="log-out-outline" size={17} color={colors.danger} />
          </View>
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </Dropdown>
      {mod.sheets}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" },
  dropdown: { position: "absolute", right: 12, width: 240, backgroundColor: colors.card, borderRadius: 8, padding: 8, boxShadow: `0px 8px 24px ${colors.shadow}` },
  label: { paddingHorizontal: 6, paddingTop: 4, fontSize: 12, fontWeight: "600", letterSpacing: 0.5, textTransform: "uppercase", color: colors.subtle },
  muted: { paddingHorizontal: 6, paddingTop: 8, paddingBottom: 8, fontSize: 14, lineHeight: 20, color: colors.subtle },
  me: { flexDirection: "row", alignItems: "center", gap: 10, padding: 4 },
  name: { fontSize: 15, fontWeight: "600", color: colors.text },
  email: { fontSize: 12.5, color: colors.subtle, marginTop: 1 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  item: { flexDirection: "row", alignItems: "center", gap: 10, padding: 6, borderRadius: 6, marginBottom: 6 },
  itemIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" },
  itemText: { fontSize: 14, fontWeight: "600", color: colors.textSoft },
  logout: { flexDirection: "row", alignItems: "center", gap: 10, padding: 6, borderRadius: 6, backgroundColor: colors.dangerBg },
  logoutIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.dangerSoft, alignItems: "center", justifyContent: "center" },
  logoutText: { fontSize: 14, fontWeight: "600", color: colors.danger },
}));
