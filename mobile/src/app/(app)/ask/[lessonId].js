import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { Text, TextInput } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { PicturePicker } from "@/components/lesson/PicturePicker";
import { api } from "@/lib/api";
import { colors } from "@/theme";

const TITLE_MAX = 150; // the website's limits
const TEXT_MAX = 5000;

// Ask a question about a lesson, like the website's form: a title, a description and one optional picture.
export default function Ask() {
  const { lessonId } = useLocalSearchParams();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [picture, setPicture] = useState(null);
  const [error, setError] = useState(null); // { error, field? }
  const [sending, setSending] = useState(false);

  async function submit() {
    if (!title.trim() || sending) return;
    setSending(true);
    setError(null);
    const res = await api.askQuestion(String(lessonId), {
      title: title.trim(),
      text,
      image: picture?.base64,
    });
    setSending(false);
    if (!res.ok)
      return setError({
        error: res.data?.error ?? "Could not post. Please try again.",
        field: res.data?.field,
      });
    router.back();
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.surface }}
      edges={["top", "bottom"]}
    >
      <TopBar title="Ask a question" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.page}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>Title or summary</Text>
              <Text style={styles.count}>
                {title.length} / {TITLE_MAX}
              </Text>
            </View>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Type your title"
              placeholderTextColor="#94a3b8"
              maxLength={TITLE_MAX}
              autoFocus
              editable={!sending}
              style={[styles.input, error?.field === "title" && styles.invalid]}
              accessibilityLabel="Title or summary"
            />

            <Text style={[styles.label, { marginTop: 18 }]}>Description</Text>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Add a description"
              placeholderTextColor="#94a3b8"
              maxLength={TEXT_MAX}
              multiline
              textAlignVertical="top"
              editable={!sending}
              style={[
                styles.input,
                styles.area,
                error?.field === "body" && styles.invalid,
              ]}
              accessibilityLabel="Description"
            />

            <Text style={[styles.label, { marginTop: 18 }]}>
              Attachment{" "}
              <Text style={styles.optional}>(optional, one picture)</Text>
            </Text>
            <View style={{ marginTop: 8 }}>
              <PicturePicker
                picture={picture}
                onChange={setPicture}
                onError={(e) => setError({ error: e })}
                disabled={sending}
              />
            </View>

            {error ? <Text style={styles.error}>{error.error}</Text> : null}
          </View>
          <Button
            title="Submit"
            onPress={submit}
            loading={sending}
            disabled={!title.trim()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 16 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 16,
    boxShadow: "0px 2px 10px rgba(15, 23, 42, 0.08)",
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: { fontSize: 15, fontWeight: "600", color: colors.text },
  optional: { fontSize: 13, fontWeight: "400", color: "#64748b" },
  count: { fontSize: 12.5, color: "#64748b" },
  input: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15.5,
    color: colors.text,
  },
  area: { minHeight: 130 },
  invalid: { borderColor: colors.danger },
  error: { marginTop: 14, fontSize: 14, color: colors.danger },
});
