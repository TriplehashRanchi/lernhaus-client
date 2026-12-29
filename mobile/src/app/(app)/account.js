import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, View } from "react-native"; // SHARE OFF: also import Share
import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppearanceSheet, appearanceLabel } from "@/components/AppearanceSheet";
import { DeleteAccountSheet } from "@/components/DeleteAccountSheet";
import { useModeration } from "@/components/community/ReportSheet";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { brand } from "@/brand";
import { createStyles, useColors, useTheme } from "@/theme";

const initials = (name) =>
  (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

function Info({ icon, label, value, last }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={[styles.info, !last && styles.line]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={18} color={colors.brand600} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={[styles.infoValue, !value && { color: colors.faint }]} numberOfLines={1}>
          {value || "Not added"}
        </Text>
      </View>
    </View>
  );
}

function Link({ icon, label, value, onPress, danger, inside, last }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.link, !last && styles.line, pressed && { backgroundColor: colors.fillSoft }]} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[styles.infoIcon, danger && { backgroundColor: colors.dangerBg }]}>
        <Ionicons name={icon} size={18} color={danger ? colors.danger : colors.textMuted} />
      </View>
      <Text style={[styles.linkText, danger && { color: colors.danger }]}>{label}</Text>
      {value ? <Text style={styles.linkValue}>{value}</Text> : null}
      <Ionicons name={danger || inside ? "chevron-forward" : "open-outline"} size={17} color={colors.faint} />
    </Pressable>
  );
}

// My account: who is signed in (name, e-mail, phone, member since), the terms and privacy policy, and deleting the
// account.
export default function Account() {
  const colors = useColors();
  const styles = useStyles();
  const { user, signOut } = useAuth(); // AFFILIATE OFF: const { user, features, signOut } = useAuth();
  const sheets = useModeration();
  const logout = () =>
    sheets.confirm({ title: "Log out?", message: "You will need a new code from your email to sign in again.", icon: "log-out-outline", action: "Log out", onConfirm: signOut });
  const [deleting, setDeleting] = useState(false);
  const { choice } = useTheme();
  const [look, setLook] = useState(false); // the Appearance sheet
  const version = Constants.expoConfig?.version ?? "";
  // Help & support: a new email to the school. Without a mail app on the phone, the address is shown to copy.
  const support = () =>
    Linking.openURL(`mailto:${brand.supportEmail}?subject=${encodeURIComponent(`${brand.name} app: help`)}`).catch(() =>
      Alert.alert("Help & support", `Write to us at ${brand.supportEmail}`, [
        { text: "Copy email", onPress: () => Clipboard.setStringAsync(brand.supportEmail).catch(() => {}) },
        { text: "Close", style: "cancel" },
      ]),
    );
  // SHARE OFF: const shareApp = () => Share.share({ message: `Learn with me on ${brand.name}: ${SITE_URL}` }).catch(() => {});
  const since = user?.memberSince ? new Date(user.memberSince).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" }) : "";
  const router = useRouter();
  const open = (path) => WebBrowser.openBrowserAsync(`${SITE_URL}${path}`).catch(() => {});

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={[]}>
      <TopBar title="My account" />
      <ScrollView contentContainerStyle={{ padding: 12, gap: 18, paddingBottom: 32 }}>
        <View style={styles.profile}>
          {user?.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(user?.name || user?.email)}</Text>
            </View>
          )}
          <Text style={styles.name} numberOfLines={1}>
            {user?.name?.trim() || "Student"}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {user?.email}
          </Text>
          <Pressable onPress={() => router.push("/edit-profile")} style={styles.editBtn} accessibilityRole="button">
            <Ionicons name="create-outline" size={16} color={colors.brand600} />
            <Text style={styles.editText}>Edit profile</Text>
          </Pressable>
        </View>

        <View>
          <Text style={styles.heading}>Account information</Text>
          <View style={styles.card}>
            <Info icon="person-outline" label="Name" value={user?.name?.trim()} />
            <Info icon="mail-outline" label="Email" value={user?.email} />
            <Info icon="call-outline" label="Phone" value={user?.phone} />
            <Info icon="calendar-outline" label="Member since" value={since} last />
          </View>
        </View>

        {/* PURCHASES OFF, AFFILIATE OFF:
        <View>
          <Text style={styles.heading}>Purchases</Text>
          <View style={styles.card}>
            <Link icon="receipt-outline" label="Purchase history" onPress={() => router.push("/purchases")} inside last />
          </View>
          {features?.isAffiliate ? (
            <View style={[styles.card, { marginTop: 10 }]}>
              <Link icon="people-circle-outline" label="Affiliate" onPress={() => router.push("/affiliate")} inside last />
            </View>
          ) : null}
        </View>
        */}

        <View>
          <Text style={styles.heading}>App</Text>
          <View style={styles.card}>
            {brand.supportEmail ? <Link icon="help-buoy-outline" label="Help & support" onPress={support} inside /> : null}
            {/* SHARE OFF: <Link icon="share-social-outline" label="Share the app" onPress={shareApp} inside /> */}
            <Link icon="contrast-outline" label="Appearance" value={appearanceLabel(choice)} onPress={() => setLook(true)} inside last />
          </View>
        </View>

        <View>
          <Text style={styles.heading}>Legal</Text>
          <View style={[styles.card, { marginBottom: 10 }]}>
            <Link icon="document-text-outline" label="Terms of use" onPress={() => open("/terms")} last />
          </View>
          <View style={styles.card}>
            <Link icon="shield-checkmark-outline" label="Privacy policy" onPress={() => open("/privacy")} last />
          </View>
        </View>

        <View>
          <Text style={styles.heading}>Danger zone</Text>
          <View style={styles.card}>
            <Link icon="trash-outline" label="Delete my account" onPress={() => setDeleting(true)} danger last />
          </View>
          <Text style={styles.hint}>Deletes your account and everything in it for good, including access to your courses.</Text>
        </View>

        <Pressable onPress={logout} style={({ pressed }) => [styles.logout, pressed && { opacity: 0.75 }]} accessibilityRole="button" accessibilityLabel="Logout">
          <Ionicons name="log-out-outline" size={22} color={colors.danger} />
          <Text style={styles.logoutText}>Logout</Text>
        </Pressable>
        {version ? <Text style={styles.version}>{brand.name} v{version}</Text> : null}
      </ScrollView>
      <DeleteAccountSheet open={deleting} onClose={() => setDeleting(false)} />
      <AppearanceSheet open={look} onClose={() => setLook(false)} />
      {sheets.sheets}
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  version: { textAlign: "center", fontSize: 12.5, color: colors.faint, marginTop: -4 },
  logout: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 56, borderRadius: 8, backgroundColor: colors.dangerBg, marginTop: 6 },
  logoutText: { fontSize: 17, fontWeight: "700", color: colors.danger },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12, paddingHorizontal: 16, height: 36, borderRadius: 8, borderWidth: 1.5, borderColor: colors.brand100, backgroundColor: colors.card },
  editText: { fontSize: 14, fontWeight: "600", color: colors.brand600 },
  profile: { alignItems: "center", gap: 4, paddingVertical: 20, backgroundColor: colors.card, borderRadius: 8, boxShadow: colors.cardShadow },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  avatarText: { fontSize: 28, fontWeight: "700", color: colors.brand700 },
  name: { fontSize: 19, fontWeight: "700", color: colors.text, paddingHorizontal: 16 },
  email: { fontSize: 14, color: colors.subtle, paddingHorizontal: 16 },
  heading: { fontSize: 11.5, fontWeight: "500", letterSpacing: 0.6, textTransform: "uppercase", color: colors.subtle, marginBottom: 8, paddingHorizontal: 4 },
  card: { backgroundColor: colors.card, borderRadius: 8, overflow: "hidden", boxShadow: colors.cardShadow },
  line: { borderBottomWidth: 1, borderBottomColor: colors.fill },
  info: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  infoIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  infoLabel: { fontSize: 12.5, color: colors.subtle },
  infoValue: { fontSize: 15.5, fontWeight: "500", color: colors.text, marginTop: 1 },
  link: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 13 },
  linkText: { flex: 1, fontSize: 15.5, fontWeight: "600", color: colors.text },
  linkValue: { fontSize: 14, color: colors.subtle },
  hint: { fontSize: 12.5, lineHeight: 18, color: colors.subtle, marginTop: 8, paddingHorizontal: 4 },
}));
