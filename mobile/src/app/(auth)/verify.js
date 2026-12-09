import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/theme";

export default function Verify() {
  const router = useRouter();
  const { signedIn } = useAuth();
  const params = useLocalSearchParams();
  const email = String(params.email ?? "");
  const length = Number(params.codeLength) || 6;
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(Number(params.resendIn) || 60);
  const sending = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function submit(value) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    const result = await api.verifyCode(email, value);
    sending.current = false;
    setBusy(false);
    if (!result.ok) {
      setCode("");
      return setError(result.data?.error ?? "That code didn't work. Please try again.");
    }
    signedIn(result.data.user);
  }

  function change(text) {
    const digits = text.replace(/\D/g, "").slice(0, length);
    setCode(digits);
    if (digits.length === length) submit(digits);
  }

  async function resend() {
    setError("");
    const result = await api.requestCode(email);
    if (!result.ok) return setError(result.data?.error ?? "We couldn't send a new code.");
    setWait(result.data.resendIn ?? 60);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Enter your code</Text>
        <Text style={styles.sub}>
          We sent a {length}-digit code to <Text style={{ fontWeight: "600", color: colors.text }}>{email}</Text>.
        </Text>
        <TextInput
          value={code}
          onChangeText={change}
          placeholder={"•".repeat(length)}
          placeholderTextColor={colors.border}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={length}
          autoFocus
          style={styles.input}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={{ marginTop: 16 }}>
          <Button title="Verify" onPress={() => submit(code)} loading={busy} disabled={code.length !== length} />
        </View>
        <View style={styles.links}>
          <Pressable onPress={resend} disabled={wait > 0}>
            <Text style={[styles.link, wait > 0 && { color: colors.muted }]}>{wait > 0 ? `Resend code in ${wait}s` : "Resend code"}</Text>
          </Pressable>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.link}>Use a different email</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: "center", padding: 24 },
  title: { fontSize: 28, fontWeight: "700", color: colors.text },
  sub: { fontSize: 15, color: colors.muted, marginTop: 6, marginBottom: 24, lineHeight: 21 },
  input: { height: 60, borderWidth: 1, borderColor: colors.border, borderRadius: 12, textAlign: "center", fontSize: 28, letterSpacing: 8, color: colors.text, backgroundColor: colors.surface },
  error: { color: colors.danger, fontSize: 14, marginTop: 10 },
  links: { marginTop: 24, alignItems: "center", gap: 16 },
  link: { color: colors.brand700, fontSize: 15, fontWeight: "600" },
});
