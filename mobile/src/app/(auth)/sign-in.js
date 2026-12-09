import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { api } from "@/lib/api";
import { colors } from "@/theme";

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    const value = email.trim().toLowerCase();
    if (!value.includes("@")) return setError("Enter the email address you used to buy your course.");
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
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
          <Image source={require("../../../assets/logo.png")} style={styles.logo} contentFit="contain" />
          <Text style={styles.title}>Sign in</Text>
          <Text style={styles.sub}>Enter your email and we&apos;ll send you a code. No password needed.</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="go"
            onSubmitEditing={submit}
            style={styles.input}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={{ marginTop: 16 }}>
            <Button title="Send code" onPress={submit} loading={busy} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: "center", padding: 24 },
  logo: { width: 180, height: 34, marginBottom: 32 },
  title: { fontSize: 28, fontWeight: "700", color: colors.text },
  sub: { fontSize: 15, color: colors.muted, marginTop: 6, marginBottom: 24, lineHeight: 21 },
  input: { height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, fontSize: 16, color: colors.text, backgroundColor: colors.surface },
  error: { color: colors.danger, fontSize: 14, marginTop: 10 },
});
