import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { Html } from "@/components/Html";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { Avatar } from "@/components/community/Avatar";
import { LinkText } from "@/components/community/LinkText";
import { useModeration } from "@/components/community/ReportSheet";
import { PicturePicker } from "@/components/lesson/PicturePicker";
import { RichEditor } from "@/components/lesson/RichEditor";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/time";
import { colors } from "@/theme";

const SLATE_500 = "#64748b";

// A picture in a question or reply, as wide as the text, keeping its shape.
function Picture({ url }) {
  const [ratio, setRatio] = useState(4 / 3);
  return (
    <Image
      source={{ uri: url }}
      style={[styles.picture, { aspectRatio: ratio }]}
      contentFit="contain"
      onLoad={(e) =>
        e.source?.width &&
        e.source?.height &&
        setRatio(Math.max(0.6, e.source.width / e.source.height))
      }
      accessibilityLabel="Attached picture"
    />
  );
}

// The text of a question or reply with its formatting (bold, lists, links), in the website's text style.
function Body({ row }) {
  if (row.html) {
    return (
      <View style={{ marginTop: 8 }}>
        <Html html={row.html} look="website" />
      </View>
    );
  }
  return row.text ? <LinkText style={styles.body}>{row.text}</LinkText> : null;
}

// One question with all its replies, like the website's. Only the student who asked (and the coach) can reply, in the
// form under the replies (formatted text and one picture, like the website's).
export default function Question() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [body, setBody] = useState(""); // the reply, as HTML
  const [round, setRound] = useState(0); // a fresh editor after each reply
  const [picture, setPicture] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const mod = useModeration();

  const load = useCallback(async () => {
    const res = await api.question(String(id));
    if (res.ok) {
      setData(res.data);
      setError("");
    } else setError(res.data?.error ?? "Something went wrong.");
  }, [id]);

  useEffect(() => {
    let live = true;
    api.question(String(id)).then((res) => {
      if (!live) return;
      if (res.ok) setData(res.data);
      else setError(res.data?.error ?? "Something went wrong.");
    });
    return () => {
      live = false;
    };
  }, [id]);

  const ready = (body || picture) && !sending;
  async function send() {
    if (!ready) return;
    setSending(true);
    setSendError("");
    const res = await api.replyToQuestion(String(id), {
      body,
      image: picture?.base64,
    });
    setSending(false);
    if (!res.ok)
      return setSendError(
        res.data?.error ?? "Could not post. Please try again.",
      );
    setBody("");
    setRound((n) => n + 1);
    setPicture(null);
    load();
  }

  function remove(kind, rowId) {
    mod.confirm({
      title: `Remove ${kind}?`,
      message: `Are you sure you want to remove this ${kind}?`,
      action: "Remove",
      onConfirm: async () => {
        const res =
          kind === "question"
            ? await api.deleteQuestion(rowId)
            : await api.deleteReply(rowId);
        if (!res.ok)
          return {
            error: res.data?.error ?? "Could not remove. Please try again.",
          };
        if (kind === "question") router.back();
        else load();
      },
    });
  }

  const q = data?.question;
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.surface }}
      edges={["top", "bottom"]}
    >
      <TopBar title="Question" subtitle={data?.chapter} />
      {!data && !error ? (
        <ActivityIndicator color={colors.brand600} style={{ marginTop: 40 }} />
      ) : !data ? (
        <View style={styles.center}>
          <Text style={styles.muted}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.page}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.card}>
              <View style={styles.head}>
                <Avatar
                  name={q.author.name}
                  url={q.author.avatarUrl}
                  size={40}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.author}>{q.author.name}</Text>
                  <Text style={styles.time}>{timeAgo(q.createdAt)}</Text>
                </View>
                {q.canRemove ? (
                  <Pressable
                    onPress={() => remove("question", q.id)}
                    hitSlop={8}
                    style={styles.bin}
                    accessibilityLabel="Remove question"
                  >
                    <Ionicons name="trash-outline" size={18} color="#94a3b8" />
                  </Pressable>
                ) : null}
              </View>
              <Text style={styles.title}>{q.title}</Text>
              <Body row={q} />
              {q.imageUrl ? <Picture url={q.imageUrl} /> : null}
            </View>

            <Text style={styles.replyCount}>
              {data.replies.length}{" "}
              {data.replies.length === 1 ? "reply" : "replies"}
            </Text>
            {data.replies.map((r) => (
              <View
                key={r.id}
                style={[styles.card, r.fromCreator && styles.fromCreator]}
              >
                <View style={styles.head}>
                  <Avatar
                    name={r.author.name}
                    url={r.author.avatarUrl}
                    size={36}
                  />
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameRow}>
                      <Text style={styles.author}>{r.author.name}</Text>
                      {r.fromCreator ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>
                            {r.author.isTeam ? "TEAM" : "CREATOR"}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.time}>{timeAgo(r.createdAt)}</Text>
                  </View>
                  {r.canRemove ? (
                    <Pressable
                      onPress={() => remove("reply", r.id)}
                      hitSlop={8}
                      style={styles.bin}
                      accessibilityLabel="Remove reply"
                    >
                      <Ionicons
                        name="trash-outline"
                        size={17}
                        color="#94a3b8"
                      />
                    </Pressable>
                  ) : null}
                </View>
                <Body row={r} />
                {r.imageUrl ? <Picture url={r.imageUrl} /> : null}
              </View>
            ))}
            {data.canReply ? (
              <View style={styles.card}>
                <Text style={styles.replyLabel}>Your reply</Text>
                <RichEditor
                  key={round}
                  placeholder="Add a reply"
                  onChange={setBody}
                  minHeight={100}
                  editable={!sending}
                />
                <View style={{ marginTop: 12 }}>
                  <PicturePicker
                    picture={picture}
                    onChange={(p) => {
                      setSendError("");
                      setPicture(p);
                    }}
                    onError={setSendError}
                    disabled={sending}
                  />
                </View>
                {sendError ? (
                  <Text style={styles.error}>{sendError}</Text>
                ) : null}
                <View style={{ marginTop: 14 }}>
                  <Button
                    title="Publish"
                    onPress={send}
                    loading={sending}
                    disabled={!ready}
                  />
                </View>
              </View>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
      {mod.sheets}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  muted: { fontSize: 14, color: SLATE_500, textAlign: "center" },
  page: { padding: 16, gap: 12, paddingBottom: 24 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 14,
    boxShadow: "0px 2px 10px rgba(15, 23, 42, 0.08)",
  },
  fromCreator: { borderLeftWidth: 3, borderLeftColor: colors.brand600 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  nameRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 6,
  },
  author: { fontSize: 14.5, fontWeight: "600", color: colors.text },
  time: { fontSize: 12.5, color: SLATE_500, marginTop: 1 },
  bin: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    lineHeight: 23,
    marginTop: 12,
  },
  body: { fontSize: 15, lineHeight: 22, color: "#1e293b", marginTop: 8 },
  picture: {
    width: "100%",
    marginTop: 12,
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
  },
  replyCount: {
    fontSize: 14,
    color: SLATE_500,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  badge: {
    backgroundColor: colors.brand600,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: "700",
    letterSpacing: 0.5,
    color: "#fff",
  },
  replyLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 8,
  },
  error: { fontSize: 13, color: colors.danger, marginTop: 8 },
});
