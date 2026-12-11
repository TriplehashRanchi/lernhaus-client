import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text, TextInput } from "@/components/Text";
import { Avatar } from "@/components/community/Avatar";
import { LinkText } from "@/components/community/LinkText";
import { useModeration } from "@/components/community/ReportSheet";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/time";
import { colors } from "@/theme";

const MAX = 2000; // the website's limit for a lesson comment
const PAGE = 20;
const SLATE_500 = "#64748b";

// "CREATOR" or "TEAM" beside a reply from the school.
function Badge({ team }) {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{team ? "TEAM" : "CREATOR"}</Text>
    </View>
  );
}

// One comment or reply: picture, name, how long ago, the text; a bin for what you may remove.
function Entry({ row, onRemove }) {
  return (
    <View style={styles.entry}>
      <Avatar name={row.author.name} url={row.author.avatarUrl} size={36} />
      <View style={{ flex: 1 }}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{row.author.name}</Text>
          {row.fromCreator ? <Badge team={row.author.isTeam} /> : null}
          <Text style={styles.time}>· {timeAgo(row.createdAt)}</Text>
        </View>
        <LinkText style={styles.body}>{row.body}</LinkText>
      </View>
      {row.canRemove ? (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          style={styles.bin}
          accessibilityLabel="Remove comment"
        >
          <Ionicons name="trash-outline" size={17} color="#94a3b8" />
        </Pressable>
      ) : null}
    </View>
  );
}

// The box to write a comment or a reply, with your picture beside it.
function Box({ me, placeholder, autoFocus, onSend }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(false);
  const ready = text.trim() && !sending;

  async function send() {
    if (!ready) return;
    setSending(true);
    setError("");
    const problem = await onSend(text.trim());
    setSending(false);
    if (problem) setError(problem);
    else setText("");
  }

  return (
    <View>
      <View style={styles.form}>
        <Avatar name={me?.name} url={me?.avatarUrl} size={36} />
        {/* A plain rounded field; the send arrow shows inside it once there is something to send. */}
        <View style={[styles.field, focused && styles.fieldOn]}>
          <TextInput
            value={text}
            onChangeText={setText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={placeholder}
            placeholderTextColor="#94a3b8"
            maxLength={MAX}
            multiline
            autoFocus={autoFocus}
            selectionColor={colors.brand600}
            cursorColor={colors.brand600}
            style={styles.input}
            accessibilityLabel={placeholder}
          />
          {text.trim() || sending ? (
            <Pressable
              onPress={send}
              disabled={!ready}
              style={styles.send}
              hitSlop={6}
              accessibilityLabel="Send"
            >
              {sending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="arrow-up" size={18} color="#fff" />
              )}
            </Pressable>
          ) : null}
        </View>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

// A comment, the "Reply" and "View N replies" links under it, then its replies and the reply box when open.
function Thread({ comment, me, lessonId, onChanged, onRemove }) {
  const [shown, setShown] = useState(false);
  const [replying, setReplying] = useState(false);
  const count = comment.replies.length;

  async function reply(text) {
    const res = await api.addLessonComment(lessonId, text, comment.id);
    if (!res.ok) return res.data?.error ?? "Could not post. Please try again.";
    setReplying(false);
    setShown(true);
    onChanged();
  }

  return (
    <View style={styles.thread}>
      <View style={styles.card}>
        <Entry row={comment} onRemove={() => onRemove(comment.id)} />
      </View>
      <View style={styles.links}>
        <Pressable
          onPress={() => setReplying((v) => !v)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityState={{ expanded: replying }}
        >
          <Text style={styles.link}>Reply</Text>
        </Pressable>
        {count > 0 ? (
          <Pressable
            onPress={() => setShown((v) => !v)}
            hitSlop={6}
            style={styles.linkRow}
            accessibilityRole="button"
            accessibilityState={{ expanded: shown }}
          >
            <Ionicons name="return-down-forward" size={15} color={SLATE_500} />
            <Text style={styles.link}>
              {shown ? "Hide" : "View"} {count}{" "}
              {count === 1 ? "reply" : "replies"}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {shown || replying ? (
        <View style={styles.replies}>
          {shown
            ? comment.replies.map((r) => (
                <View key={r.id} style={[styles.card, styles.replyCard]}>
                  <Entry row={r} onRemove={() => onRemove(r.id)} />
                </View>
              ))
            : null}
          {replying ? (
            <View style={[styles.card, styles.replyCard]}>
              <Box
                me={me}
                placeholder="Write a reply…"
                autoFocus
                onSend={reply}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// The comments under a lesson, newest first, like the website's: anyone who can open the lesson reads and writes them.
export function LessonComments({ lessonId }) {
  const [data, setData] = useState(null); // { me, total, comments } or { error }
  const [take, setTake] = useState(PAGE);
  const mod = useModeration();

  const load = useCallback(async () => {
    const res = await api.lessonComments(lessonId, take);
    setData(
      res.ok
        ? res.data
        : { error: res.data?.error ?? "Could not load the comments." },
    );
  }, [lessonId, take]);

  useEffect(() => {
    let live = true;
    api
      .lessonComments(lessonId, take)
      .then(
        (res) =>
          live &&
          setData(
            res.ok
              ? res.data
              : { error: res.data?.error ?? "Could not load the comments." },
          ),
      );
    return () => {
      live = false;
    };
  }, [lessonId, take]);

  async function post(text) {
    const res = await api.addLessonComment(lessonId, text);
    if (!res.ok) return res.data?.error ?? "Could not post. Please try again.";
    load();
  }

  function remove(id) {
    mod.confirm({
      title: "Remove comment?",
      message: "Are you sure you want to remove this comment?",
      action: "Remove",
      onConfirm: async () => {
        const res = await api.deleteLessonComment(id);
        if (!res.ok)
          return {
            error: res.data?.error ?? "Could not remove. Please try again.",
          };
        load();
      },
    });
  }

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>
        Comments{data?.total ? ` (${data.total})` : ""}
      </Text>
      {!data ? (
        <ActivityIndicator
          color={colors.brand600}
          style={{ marginVertical: 16 }}
        />
      ) : data.error ? (
        <Text style={styles.muted}>{data.error}</Text>
      ) : (
        <>
          <Box me={data.me} placeholder="Add a comment…" onSend={post} />
          {data.comments.length === 0 ? (
            <Text
              style={[
                styles.muted,
                { textAlign: "center", paddingVertical: 12 },
              ]}
            >
              No comments yet. Be the first to write one.
            </Text>
          ) : (
            data.comments.map((c) => (
              <Thread
                key={c.id}
                comment={c}
                me={data.me}
                lessonId={lessonId}
                onChanged={load}
                onRemove={remove}
              />
            ))
          )}
          {data.total > data.comments.length ? (
            <Pressable onPress={() => setTake((n) => n + PAGE)} hitSlop={6}>
              <Text style={styles.more}>Show more comments</Text>
            </Pressable>
          ) : null}
        </>
      )}
      {mod.sheets}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginTop: 24 },
  heading: { fontSize: 17, fontWeight: "700", color: colors.text },
  muted: { fontSize: 14, color: SLATE_500 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 14,
    boxShadow: "0px 2px 10px rgba(15, 23, 42, 0.08)",
  },
  entry: { flexDirection: "row", gap: 12 },
  nameRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 6,
  },
  name: { fontSize: 14.5, fontWeight: "600", color: colors.text },
  time: { fontSize: 13, color: SLATE_500 },
  body: { fontSize: 15, lineHeight: 21, color: "#1e293b", marginTop: 2 },
  bin: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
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
  links: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingHorizontal: 8,
  },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  link: { fontSize: 13.5, fontWeight: "600", color: SLATE_500 },
  thread: { gap: 8 },
  replies: { marginLeft: 32, gap: 8 },
  replyCard: { padding: 12 },
  form: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  field: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    minHeight: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#fff",
    paddingLeft: 16,
    paddingRight: 5,
  },
  fieldOn: { borderColor: colors.brand600 },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    paddingTop: 10,
    paddingBottom: 10,
    paddingRight: 8,
    fontSize: 15,
    color: colors.text,
  },
  send: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginBottom: 4,
    backgroundColor: colors.brand600,
    alignItems: "center",
    justifyContent: "center",
  },
  error: {
    fontSize: 13,
    color: colors.danger ?? "#dc2626",
    marginTop: 6,
    marginLeft: 46,
  },
  more: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.brand600,
    paddingVertical: 4,
  },
});
