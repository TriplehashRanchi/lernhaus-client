import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text, TextInput } from "@/components/Text";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/Button";
import { api } from "@/lib/api";
import { SITE_URL } from "@/lib/config";
import { colors } from "@/theme";

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    const value = email.trim().toLowerCase();
    if (!value.includes("@")) return setError("Enter a valid email address.");
    setBusy(true);
    setError("");
    const result = await api.requestCode(value);
    setBusy(false);
    if (!result.ok) return setError(result.data?.error ?? "Something went wrong. Please try again.");
    router.push({
      pathname: "/verify",
      params: { email: value, resendIn: String(result.data.resendIn ?? 60), codeLength: String(result.data.codeLength ?? 6) },
    });
  }

  return (
    <AuthShell
      title="Login to AcademyPilot"
      subtitle="Welcome back! Please enter your details."
      footer={
        <Text family="jakarta" style={styles.legal}>
          By continuing, you agree to our{" "}
          <Text family="jakarta" style={styles.legalLink} onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/terms`)}>
            Terms of Service
          </Text>{" "}
          and{" "}
          <Text family="jakarta" style={styles.legalLink} onPress={() => WebBrowser.openBrowserAsync(`${SITE_URL}/privacy`)}>
            Privacy Policy
          </Text>
          .
        </Text>
      }
    >
      <Text family="jakarta" style={styles.label}>Email address</Text>
      <View style={[styles.field, focused && styles.fieldFocused, !!error && styles.fieldError]}>
        <TextInput family="jakarta"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            if (error) setError("");
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="you@example.com"
          placeholderTextColor="#94a3b8"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="go"
          onSubmitEditing={submit}
          style={styles.input}
        />
      </View>
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={16} color={colors.danger} />
          <Text family="jakarta" style={styles.error}>{error}</Text>
        </View>
      ) : null}

      <View style={{ marginTop: 20 }}>
        <Button family="jakarta" title="Request OTP" onPress={submit} loading={busy} />
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: "600", color: colors.text, marginTop: 28, marginBottom: 8 },
  field: { flexDirection: "row", alignItems: "center", height: 52, borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 8, paddingHorizontal: 14, backgroundColor: "#fff" },
  fieldFocused: { borderColor: colors.brand600, borderWidth: 2, paddingHorizontal: 13 },
  fieldError: { borderColor: colors.danger },
  input: { flex: 1, fontSize: 16, color: colors.text, height: "100%" },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  legal: { fontSize: 14, lineHeight: 21, color: "#1e293b", textAlign: "center" },
  legalLink: { color: colors.brand600, fontWeight: "600" },
  error: { color: colors.danger, fontSize: 13, flex: 1 },
});
