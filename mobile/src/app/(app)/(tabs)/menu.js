import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import { Text } from "@/components/Text";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { colors } from "@/theme";

function Row({ icon, label, onPress, danger }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}>
      <View style={[styles.rowIcon, danger && { backgroundColor: "#fee2e2" }]}>
        <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.brand600} />
      </View>
      <Text style={[styles.rowLabel, danger && { color: colors.danger }]}>{label}</Text>
      {danger ? null : <Ionicons name="chevron-forward" size={18} color="#94a3b8" />}
    </Pressable>
  );
}

// The Menu tab: who is signed in, the other student pages, and log out.
export default function Menu() {
  const router = useRouter();
  const { user, features, signOut } = useAuth();
  const name = user?.name?.trim() || "Student";
  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  const logout = () =>
    Alert.alert("Log out?", "You will need a new code from your email to sign in again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: signOut },
    ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <AppHeader title="Menu" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {user?.email}
            </Text>
          </View>
        </View>

        <View style={styles.group}>
          <Row icon="person-circle-outline" label="My account" onPress={() => router.push("/account")} />
          <Row icon="ribbon-outline" label="Certificates" onPress={() => router.push("/certificates")} />
          {features?.storefrontSlug ? (
            <Row
              icon="storefront-outline"
              label="Storefront"
              onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/c/${encodeURIComponent(features.storefrontSlug)}`)}
            />
          ) : null}
          {features?.isAffiliate ? <Row icon="people-circle-outline" label="Affiliate" onPress={() => router.push("/affiliate")} /> : null}
        </View>

        <View style={styles.group}>
          <Row icon="log-out-outline" label="Log out" onPress={logout} danger />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 20, fontWeight: "700", color: colors.brand700 },
  name: { fontSize: 17, fontWeight: "700", color: colors.text },
  email: { fontSize: 14, color: colors.muted, marginTop: 2 },
  group: { backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: -1 },
  rowIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, fontSize: 16, fontWeight: "500", color: colors.text },
});
