import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useVideoPlayer, VideoView } from "expo-video";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, TextInput } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

function fileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Plays a picked video or audio file from the phone, with the usual controls.
function Player({ uri, audio }) {
  const styles = useStyles();
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return (
    <View style={{ flex: 1, justifyContent: "center" }}>
      {audio ? (
        <View style={styles.audioArt}>
          <Ionicons name="musical-notes" size={64} color="rgba(255,255,255,0.85)" />
        </View>
      ) : null}
      <VideoView player={player} style={audio ? styles.audioBar : StyleSheet.absoluteFill} contentFit="contain" nativeControls />
    </View>
  );
}

// The full-screen look at a picked file before it is sent, like a chat app: the photo, the video or audio to play, or
// the document's name and size, with a caption box and the send button at the bottom.
//   file: { uri, name, size, kind: "image" | "video" | "audio" | "file" } or null when closed
export function SendPreview({ file, caption, onCaption, onSend, onCancel, sending }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Modal visible={Boolean(file)} animationType="slide" onRequestClose={sending ? () => {} : onCancel} statusBarTranslucent>
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <View style={styles.top}>
          <Pressable onPress={onCancel} disabled={sending} style={styles.round} hitSlop={10} accessibilityLabel="Cancel">
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
          <Text style={styles.name} numberOfLines={1}>
            {file?.name}
          </Text>
        </View>

        <View style={styles.body}>
          {!file ? null : file.kind === "image" ? (
            <Image source={{ uri: file.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
          ) : file.kind === "video" || file.kind === "audio" ? (
            <Player uri={file.uri} audio={file.kind === "audio"} />
          ) : (
            <View style={styles.doc}>
              <View style={styles.docIcon}>
                <Ionicons name="document-text-outline" size={44} color={colors.brand600} />
              </View>
              <Text style={styles.docName} numberOfLines={3}>
                {file.name}
              </Text>
              <Text style={styles.docSize}>{[file.name.split(".").pop()?.toUpperCase(), fileSize(file.size)].filter(Boolean).join(" · ")}</Text>
            </View>
          )}
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.bottom}>
            <TextInput value={caption} onChangeText={onCaption} placeholder="Add a caption…" placeholderTextColor="#94a3b8" multiline maxLength={2000} style={styles.input} editable={!sending} />
            <Pressable onPress={onSend} disabled={sending} style={[styles.send, sending && { opacity: 0.5 }]} accessibilityLabel="Send">
              <Ionicons name="send" size={20} color="#fff" style={{ marginLeft: 2 }} />
            </Pressable>
          </View>
          {sending ? <Text style={styles.sending}>Sending…</Text> : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  screen: { flex: 1, backgroundColor: "#0b1220" },
  top: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 8 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  name: { flex: 1, fontSize: 15, fontWeight: "600", color: "#fff" },
  body: { flex: 1 },
  audioArt: { alignSelf: "center", width: 160, height: 160, borderRadius: 80, backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center", marginBottom: 24 },
  audioBar: { height: 80, marginHorizontal: 16 },
  doc: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, gap: 10 },
  docIcon: { width: 96, height: 96, borderRadius: 20, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  docName: { fontSize: 17, fontWeight: "600", color: "#fff", textAlign: "center" },
  docSize: { fontSize: 13, color: "#94a3b8" },
  bottom: { flexDirection: "row", alignItems: "flex-end", gap: 10, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8 },
  input: { flex: 1, minHeight: 46, maxHeight: 120, borderRadius: 23, backgroundColor: "rgba(255,255,255,0.1)", paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12, fontSize: 16, color: "#fff" },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.brand600, alignItems: "center", justifyContent: "center" },
  sending: { textAlign: "center", fontSize: 12.5, color: "#94a3b8", paddingBottom: 6 },
}));
