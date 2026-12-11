import { useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/Text";
import { Sheet } from "@/components/community/Sheet";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { createStyles, useColors } from "@/theme";

const WORD = "DELETE"; // what the server expects as the confirmation; the button itself is the confirmation here
const LOST = [
  { icon: "school-outline", text: "Access to every course you bought. Getting it back means buying again." },
  { icon: "stats-chart-outline", text: "Your progress, quiz results and certificates" },
  { icon: "trophy-outline", text: "Your points and badges" },
  { icon: "chatbubbles-outline", text: "Your comments, questions and messages, including chats with coaches" },
];

// "Delete your account?": what is lost for good, what stays, and a button to confirm. After it worked, the
// person is signed out and lands on the sign-in screen.
export function DeleteAccountSheet({ open, onClose }) {
  const colors = useColors();
  const styles = useStyles();
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await api.deleteAccount(WORD);
    if (!res.ok) {
      setBusy(false);
      return setError(res.data?.error ?? "Something went wrong. Please try again.");
    }
    await signOut();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      locked={busy}
      onClosed={() => setError("")}
    >
      <View style={styles.head}>
        <View style={styles.icon}>
          <Ionicons name="person-remove-outline" size={26} color={colors.danger} />
        </View>
        <Text style={styles.title}>Delete your account?</Text>
        <Text style={styles.sub}>This can&apos;t be undone. You will lose, for good:</Text>
      </View>
      <View style={styles.list}>
        {LOST.map((l) => (
          <View key={l.icon} style={styles.row}>
            <Ionicons name={l.icon} size={19} color={colors.textMuted} />
            <Text style={styles.rowText}>{l.text}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>Your payment records stay with the schools you bought from, as they need them for their accounts.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable onPress={remove} disabled={busy} style={[styles.button, { backgroundColor: colors.danger, marginTop: 18 }, busy && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel="Delete my account">
        <Text style={styles.buttonText}>{busy ? "Deleting…" : "Delete my account"}</Text>
      </Pressable>
      <Pressable onPress={onClose} disabled={busy} style={[styles.button, { backgroundColor: colors.fill }]} accessibilityRole="button" accessibilityLabel="Cancel">
        <Text style={[styles.buttonText, { color: colors.textSoft }]}>Cancel</Text>
      </Pressable>
    </Sheet>
  );
}

const useStyles = createStyles((colors) => ({
  head: { alignItems: "center", gap: 6 },
  icon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.dangerBg, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 19, fontWeight: "700", color: colors.text, marginTop: 6 },
  sub: { fontSize: 14.5, color: colors.subtle, textAlign: "center" },
  list: { gap: 12, marginTop: 16, paddingHorizontal: 4 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  rowText: { flex: 1, fontSize: 14.5, lineHeight: 20, color: colors.textSoft },
  note: { fontSize: 12.5, lineHeight: 18, color: colors.subtle, marginTop: 14, paddingHorizontal: 4 },
  error: { marginTop: 10, fontSize: 13.5, color: colors.danger, textAlign: "center" },
  button: { height: 50, borderRadius: 8, alignItems: "center", justifyContent: "center", marginTop: 10 },
  buttonText: { fontSize: 16, fontWeight: "600", color: colors.onBrand },
}));
