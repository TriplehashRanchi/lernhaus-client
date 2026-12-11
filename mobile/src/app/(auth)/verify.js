import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Text, TextInput } from "@/components/Text";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/Button";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { createStyles, useColors } from "@/theme";

export default function Verify() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const { signedIn } = useAuth();
  const params = useLocalSearchParams();
  const email = String(params.email ?? "");
  const length = Number(params.codeLength) || 6;
  const [code, setCode] = useState("");
  const [focused, setFocused] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wait, setWait] = useState(Number(params.resendIn) || 60);
  const sending = useRef(false);
  const input = useRef(null);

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
      input.current?.focus();
      return setError(result.data?.error ?? "That code didn't work. Please try again.");
    }
    signedIn(result.data.user);
  }

  function change(text) {
    const digits = text.replace(/\D/g, "").slice(0, length);
    setCode(digits);
    if (error) setError("");
    if (digits.length === length) submit(digits);
  }

  async function resend() {
    setError("");
    const result = await api.requestCode(email);
    if (!result.ok) return setError(result.data?.error ?? "We couldn't send a new code.");
    setWait(result.data.resendIn ?? 60);
  }

  return (
    <AuthShell
      title="Enter your code"
      subtitle={`We sent a ${length}-digit code to ${email}. It expires in a few minutes.`}
      onBack={() => router.back()}
    >
      <Pressable onPress={() => input.current?.focus()} style={styles.boxes} accessibilityLabel="Code">
        {Array.from({ length }, (_, i) => {
          const active = focused && i === Math.min(code.length, length - 1) && !busy;
          return (
            <View key={i} style={[styles.box, code[i] && styles.boxFilled, active && styles.boxActive, !!error && styles.boxError]}>
              <Text family="jakarta" style={styles.digit}>{code[i] ?? ""}</Text>
            </View>
          );
        })}
        <TextInput family="jakarta"
          ref={input}
          value={code}
          onChangeText={change}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={length}
          autoFocus
          caretHidden
          style={styles.hidden}
        />
      </Pressable>

      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={16} color={colors.danger} />
          <Text family="jakarta" style={styles.error}>{error}</Text>
        </View>
      ) : null}

      <View style={{ marginTop: 24 }}>
        <Button family="jakarta" title="Verify and sign in" loadingTitle="Verifying…" onPress={() => submit(code)} loading={busy} disabled={code.length !== length} />
      </View>

      <View style={styles.links}>
        <Pressable onPress={resend} disabled={wait > 0} hitSlop={8}>
          <Text family="jakarta" style={[styles.link, wait > 0 && { color: colors.muted }]}>{wait > 0 ? `Resend code in ${wait}s` : "Resend code"}</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text family="jakarta" style={styles.link}>Edit email</Text>
        </Pressable>
      </View>
    </AuthShell>
  );
}

const useStyles = createStyles((colors) => ({
  boxes: { flexDirection: "row", justifyContent: "space-between", gap: 8, marginTop: 32 },
  box: { flex: 1, height: 56, maxWidth: 52, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: "center", justifyContent: "center" },
  boxFilled: { borderColor: colors.faint },
  boxActive: { borderColor: colors.brand600, borderWidth: 2 },
  boxError: { borderColor: colors.danger },
  digit: { fontSize: 22, fontWeight: "600", color: colors.text },
  hidden: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, opacity: 0.02, color: "transparent" },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14 },
  error: { color: colors.danger, fontSize: 13, flex: 1 },
  links: { marginTop: 26, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  link: { color: colors.brand700, fontSize: 14, fontWeight: "600" },
}));
