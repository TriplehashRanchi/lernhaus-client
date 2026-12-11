import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text, TextInput } from "@/components/Text";
import { CommentsSkeleton } from "@/components/Skeleton";
import { Avatar } from "@/components/community/Avatar";
import { LinkText } from "@/components/community/LinkText";
import { useModeration } from "@/components/community/ReportSheet";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/time";
import { createStyles, useColors } from "@/theme";

const MAX = 2000; // the website's limit for a lesson comment
const PAGE = 20;

// "CREATOR" or "TEAM" beside a reply from the school.
function Badge({ team }) {
  const styles = useStyles();
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{team ? "TEAM" : "CREATOR"}</Text>
    </View>
  );
}

// One comment or reply: picture, name, how long ago, the text; a bin for what you may remove.
function Entry({ row, onRemove }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={[styles.entry, row.pending && { opacity: 0.6 }]}>
      <Avatar name={row.author.name} url={row.author.avatarUrl} size={36} />
      <View style={{ flex: 1 }}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{row.author.name}</Text>
          {row.fromCreator ? <Badge team={row.author.isTeam} /> : null}
          <Text style={styles.time}>
            · {row.pending ? "Sending…" : timeAgo(row.createdAt)}
          </Text>
        </View>
        <LinkText style={styles.body}>{row.body}</LinkText>
      </View>
      {row.canRemove && !row.pending ? (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          style={styles.bin}
          accessibilityLabel="Remove comment"
        >
          <Ionicons name="trash-outline" size={17} color={colors.faint} />
        </Pressable>
      ) : null}
    </View>
  );
}

// The box to write a comment or a reply, with your picture beside it. Sending empties it at once (the comment shows
// in the list, marked "Sending…"); if the server refuses, the text comes back with the reason under it.
function Box({ me, placeholder, autoFocus, onSend }) {
  const colors = useColors();
  const styles = useStyles();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(false);
  const ready = text.trim();

  async function send() {
    const body = text.trim();
    if (!body) return;
    setText("");
    setError("");
    const problem = await onSend(body);
    if (problem) {
      setError(problem);
      setText((now) => now || body);
    }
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
            placeholderTextColor={colors.faint}
            maxLength={MAX}
            multiline
            autoFocus={autoFocus}
            selectionColor={colors.brand600}
            cursorColor={colors.brand600}
            style={styles.input}
            accessibilityLabel={placeholder}
          />
          {ready ? (
            <Pressable
              onPress={send}
              style={styles.send}
              hitSlop={6}
              accessibilityLabel="Send"
            >
              <Ionicons name="arrow-up" size={18} color={colors.onBrand} />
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
  const colors = useColors();
  const styles = useStyles();
  const [shown, setShown] = useState(false);
  const [replying, setReplying] = useState(false);
  const [sending, setSending] = useState([]); // replies on their way to the server, shown faded
  const count = comment.replies.length;

  async function reply(text) {
    const temp = {
      id: `pending-${Date.now()}`,
      author: { name: me?.name, avatarUrl: me?.avatarUrl },
      body: text,
      createdAt: new Date().toISOString(),
      pending: true,
    };
    setShown(true);
    setSending((list) => [...list, temp]);
    const res = await api.addLessonComment(lessonId, text, comment.id);
    if (!res.ok) {
      setSending((list) => list.filter((r) => r.id !== temp.id));
      return res.data?.error ?? "Could not post. Please try again.";
    }
    setReplying(false);
    await onChanged();
    setSending((list) => list.filter((r) => r.id !== temp.id));
  }

  return (
    <View style={styles.thread}>
      <View style={styles.card}>
        <Entry row={comment} onRemove={() => onRemove(comment.id)} />
      </View>
      {comment.pending ? null : (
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
              <Ionicons
                name="return-down-forward"
                size={15}
                color={colors.subtle}
              />
              <Text style={styles.link}>
                {shown ? "Hide" : "View"} {count}{" "}
                {count === 1 ? "reply" : "replies"}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
      {shown || replying ? (
        <View style={styles.replies}>
          {shown
            ? [...comment.replies, ...sending].map((r) => (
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
  const colors = useColors();
  const styles = useStyles();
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

  // The new comment goes at the top at once, faded with "Sending…", and is swapped for the saved one when it lands.
  async function post(text) {
    const temp = {
      id: `pending-${Date.now()}`,
      author: { name: data.me?.name, avatarUrl: data.me?.avatarUrl },
      body: text,
      createdAt: new Date().toISOString(),
      replies: [],
      pending: true,
    };
    setData((d) => ({ ...d, comments: [temp, ...d.comments] }));
    const res = await api.addLessonComment(lessonId, text);
    if (!res.ok) {
      setData((d) => ({
        ...d,
        comments: d.comments.filter((c) => c.id !== temp.id),
      }));
      return res.data?.error ?? "Could not post. Please try again.";
    }
    await load();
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
        <CommentsSkeleton />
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

const useStyles = createStyles((colors) => ({
  section: { gap: 12, marginTop: 24 },
  heading: { fontSize: 17, fontWeight: "700", color: colors.text },
  muted: { fontSize: 14, color: colors.subtle },
  card: {
    backgroundColor: colors.card,
    borderRadius: 8,
    padding: 14,
    boxShadow: colors.cardShadow,
  },
  entry: { flexDirection: "row", gap: 12 },
  nameRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 6,
  },
  name: { fontSize: 14.5, fontWeight: "600", color: colors.text },
  time: { fontSize: 13, color: colors.subtle },
  body: { fontSize: 15, lineHeight: 21, color: colors.muted, marginTop: 2 },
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
    color: colors.onBrand,
  },
  links: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingHorizontal: 8,
  },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  link: { fontSize: 13.5, fontWeight: "600", color: colors.subtle },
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
    borderColor: colors.border,
    backgroundColor: colors.card,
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
    color: colors.danger,
    marginTop: 6,
    marginLeft: 46,
  },
  more: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.brand600,
    paddingVertical: 4,
  },
}));
