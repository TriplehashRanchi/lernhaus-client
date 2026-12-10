import { useCallback, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { Text, TextInput } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { useModeration } from "@/components/community/ReportSheet";
import { api } from "@/lib/api";
import { colors } from "@/theme";

function Field({ label, error, hint, ...input }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor="#94a3b8" autoCorrect={false} style={[styles.input, error && styles.inputBad]} {...input} />
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

// Where one coach pays this affiliate: a bank account, a UPI ID, or both (the same rules as the website). The saved
// account number is never sent back: only its last four digits, and leaving it blank keeps it.
export default function AffiliatePayment() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const sheets = useModeration();
  const [block, setBlock] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ accountName: "", accountNumber: "", accountNumberConfirm: "", ifsc: "", upiId: "" });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await api.affiliate();
    const found = res.ok ? res.data.blocks?.find((b) => b.id === id) : null;
    if (!found) return setLoadError(res.ok ? "This affiliate account was not found." : res.data?.error ?? "Could not load your details.");
    setBlock(found);
    setForm({ accountName: found.bank?.name ?? "", accountNumber: "", accountNumberConfirm: "", ifsc: found.bank?.ifsc ?? "", upiId: found.upiId ?? "" });
  }, [id]);

  // Loaded once, when the screen opens (not again on focus, so typing is never overwritten).
  const [started, setStarted] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (started) return;
      setStarted(true);
      load();
    }, [started, load])
  );

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: key === "ifsc" ? value.toUpperCase() : key.startsWith("accountNumber") ? value.replace(/\D/g, "") : value }));

  async function save(details) {
    if (saving) return;
    setSaving(true);
    setErrors({});
    setMessage("");
    const res = await api.saveAffiliatePayment(id, details);
    setSaving(false);
    if (!res.ok) {
      setErrors(res.data?.fieldErrors ?? {});
      setMessage(res.data?.error ?? "Could not save. Please try again.");
      return;
    }
    router.back();
  }

  function removeBank() {
    sheets.confirm({
      title: "Remove bank account?",
      message: "Your bank account will be removed from these payment details.",
      icon: "trash-outline",
      action: "Remove",
      onConfirm: () => save({ upiId: form.upiId, removeBank: true }),
    });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <TopBar title="Payment details" subtitle={block?.creatorName} />
      {!block && !loadError ? (
        <View style={{ padding: 16, gap: 14 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} style={{ height: 70, borderRadius: 8 }} />
          ))}
        </View>
      ) : !block ? (
        <View style={styles.center}>
          <Text style={styles.hint}>{loadError}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button
              title="Try again"
              onPress={() => {
                setLoadError("");
                load();
              }}
            />
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
            <Text style={styles.intro}>Add a bank account, a UPI ID, or both. {block.creatorName} pays your commission to these details.</Text>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Bank account</Text>
              <Field label="Name on the bank account" value={form.accountName} onChangeText={set("accountName")} maxLength={80} autoCapitalize="words" error={errors.accountName} />
              <Field
                label="Bank account number"
                value={form.accountNumber}
                onChangeText={set("accountNumber")}
                keyboardType="number-pad"
                maxLength={18}
                placeholder={block.bank ? `Saved: XXXX XXXX ${block.bank.last4}` : undefined}
                hint={block.bank ? "Leave blank to keep the saved one." : undefined}
                error={errors.accountNumber}
              />
              <Field label="Confirm account number" value={form.accountNumberConfirm} onChangeText={set("accountNumberConfirm")} keyboardType="number-pad" maxLength={18} error={errors.accountNumberConfirm} />
              <Field label="IFSC code" value={form.ifsc} onChangeText={set("ifsc")} maxLength={11} autoCapitalize="characters" placeholder="e.g. HDFC0001234" error={errors.ifsc} />
              {block.bank ? (
                <Pressable onPress={removeBank} disabled={saving} hitSlop={6} style={styles.remove} accessibilityRole="button">
                  <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  <Text style={styles.removeText}>Remove bank account</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>UPI</Text>
              <Field label="UPI ID (optional)" value={form.upiId} onChangeText={set("upiId")} maxLength={320} autoCapitalize="none" keyboardType="email-address" placeholder="name@bank" error={errors.upiId} />
            </View>

            <Text style={styles.note}>Your UPI ID and bank account number are stored encrypted, and you only ever see the last four digits of the account number.</Text>
            {message ? <Text style={[styles.error, { textAlign: "center" }]}>{message}</Text> : null}
          </ScrollView>
          <View style={styles.bar}>
            <Pressable onPress={() => save(form)} disabled={saving} style={[styles.save, saving && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel="Save payment details">
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save payment details</Text>}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
      {sheets.sheets}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 14, lineHeight: 20, color: "#475569" },
  card: { backgroundColor: "#fff", borderRadius: 8, padding: 16, gap: 14, boxShadow: "0px 1px 3px rgba(15, 23, 42, 0.08)" },
  cardTitle: { fontSize: 15.5, fontWeight: "700", color: colors.text },
  label: { fontSize: 13.5, fontWeight: "600", color: "#334155" },
  input: { height: 48, borderRadius: 10, borderWidth: 1.5, borderColor: "#e2e8f0", paddingHorizontal: 14, fontSize: 16, color: colors.text, backgroundColor: "#fff" },
  inputBad: { borderColor: "#dc2626" },
  hint: { fontSize: 12.5, color: "#64748b" },
  error: { fontSize: 13, color: "#dc2626" },
  remove: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingVertical: 4 },
  removeText: { fontSize: 14, fontWeight: "600", color: colors.danger },
  note: { fontSize: 12.5, lineHeight: 18, color: "#64748b", paddingHorizontal: 4 },
  bar: { padding: 16, paddingTop: 10, backgroundColor: colors.surface },
  save: { height: 50, borderRadius: 25, backgroundColor: colors.brand600, alignItems: "center", justifyContent: "center" },
  saveText: { fontSize: 16, fontWeight: "600", color: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
});
