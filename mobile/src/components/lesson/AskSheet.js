import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/Button";
import { Text, TextInput } from "@/components/Text";
import {
  FormSheet,
  useSheetStyles,
  useSheet,
} from "@/components/lesson/FormSheet";
import { PicturePicker } from "@/components/lesson/PicturePicker";
import { RichEditor } from "@/components/lesson/RichEditor";
import { api } from "@/lib/api";
import { useColors } from "@/theme";

const TITLE_MAX = 150; // the website's limit (the description's is checked on the server)

// The form inside the sheet. It is mounted on each opening, so it always starts empty.
function AskForm({ lessonId, onAsked }) {
  const colors = useColors();
  const styles = useSheetStyles();
  const sheet = useSheet();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState(""); // the description, as HTML
  const [picture, setPicture] = useState(null);
  const [error, setError] = useState(null); // { error, field? }
  const [sending, setSending] = useState(false);

  async function submit() {
    if (!title.trim() || sending) return;
    setSending(true);
    sheet.setBusy(true);
    setError(null);
    const res = await api.askQuestion(String(lessonId), {
      title: title.trim(),
      body,
      image: picture?.base64,
    });
    setSending(false);
    sheet.setBusy(false);
    if (!res.ok)
      return setError({
        error: res.data?.error ?? "Could not post. Please try again.",
        field: res.data?.field,
      });
    onAsked();
  }

  return (
    <>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Title or summary</Text>
        <Text style={styles.count}>
          {title.length} / {TITLE_MAX}
        </Text>
      </View>
      <TextInput
        value={title}
        onChangeText={setTitle}
        onFocus={sheet.onFieldFocus}
        placeholder="Type your title"
        placeholderTextColor={colors.faint}
        maxLength={TITLE_MAX}
        autoFocus
        editable={!sending}
        style={[styles.input, error?.field === "title" && styles.invalid]}
        accessibilityLabel="Title or summary"
      />

      <Text style={[styles.label, { marginTop: 18 }]}>Description</Text>
      <View style={{ marginTop: 8 }} {...sheet.editorBox}>
        <RichEditor
          onFocus={sheet.onEditorFocus}
          placeholder="Add a description"
          onChange={setBody}
          minHeight={140}
          editable={!sending}
          invalid={error?.field === "body"}
        />
      </View>

      <Text style={[styles.label, { marginTop: 18 }]}>
        Attachment <Text style={styles.optional}>(optional, one picture)</Text>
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

      <View style={{ marginTop: 20 }}>
        <Button
          title="Submit"
          loadingTitle="Submitting…"
          onPress={submit}
          loading={sending}
          disabled={!title.trim()}
        />
      </View>
    </>
  );
}

// Ask a question about a lesson in a sheet that slides up from the bottom, like the website's form: a title, a
// description (bold, italic, lists and links) and one optional picture.
export function AskSheet({ lessonId, open, onClose, onAsked }) {
  return (
    <FormSheet open={open} title="Ask a question" onClose={onClose}>
      <AskForm lessonId={lessonId} onAsked={onAsked} />
    </FormSheet>
  );
}
