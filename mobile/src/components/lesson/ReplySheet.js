import { useState } from "react";
import { View } from "react-native";
import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import {
  FormSheet,
  useSheetStyles,
  useSheet,
} from "@/components/lesson/FormSheet";
import { PicturePicker } from "@/components/lesson/PicturePicker";
import { RichEditor } from "@/components/lesson/RichEditor";
import { api } from "@/lib/api";

// The form inside the sheet. It is mounted on each opening, so it always starts empty.
function ReplyForm({ questionId, onReplied }) {
  const styles = useSheetStyles();
  const sheet = useSheet();
  const [body, setBody] = useState(""); // the reply, as HTML
  const [picture, setPicture] = useState(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const ready = (body || picture) && !sending;
  async function send() {
    if (!ready) return;
    setSending(true);
    sheet.setBusy(true);
    setError("");
    const res = await api.replyToQuestion(String(questionId), {
      body,
      image: picture?.base64,
    });
    setSending(false);
    sheet.setBusy(false);
    if (!res.ok)
      return setError(res.data?.error ?? "Could not post. Please try again.");
    onReplied();
  }

  return (
    <>
      <View {...sheet.editorBox}>
        <RichEditor
          onFocus={sheet.onEditorFocus}
          placeholder="Add a reply"
          onChange={setBody}
          minHeight={140}
          editable={!sending}
        />
      </View>

      <Text style={[styles.label, { marginTop: 18 }]}>
        Attachment <Text style={styles.optional}>(optional, one picture)</Text>
      </Text>
      <View style={{ marginTop: 8 }}>
        <PicturePicker
          picture={picture}
          onChange={(p) => {
            setError("");
            setPicture(p);
          }}
          onError={setError}
          disabled={sending}
        />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={{ marginTop: 20 }}>
        <Button
          title="Publish"
          loadingTitle="Publishing…"
          onPress={send}
          loading={sending}
          disabled={!ready}
        />
      </View>
    </>
  );
}

// Reply to a question in a sheet that slides up from the bottom: formatted text and one optional picture, like the
// website's reply form.
export function ReplySheet({ questionId, open, onClose, onReplied }) {
  return (
    <FormSheet open={open} title="Your reply" onClose={onClose}>
      <ReplyForm questionId={questionId} onReplied={onReplied} />
    </FormSheet>
  );
}
