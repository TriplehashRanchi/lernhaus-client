import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { PostSkeleton } from "@/components/Skeleton";
import { Text, TextInput } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { LinkText } from "@/components/community/LinkText";
import { PostCard } from "@/components/community/PostCard";
import { useModeration } from "@/components/community/ReportSheet";
import { api } from "@/lib/api";
import { schoolBlock, useHiddenAuthors } from "@/lib/hidden-authors";
import { useAuth } from "@/lib/auth";
import { postChanged, toggleLike } from "@/lib/community-events";
import { timeAgo } from "@/lib/time";
import { createStyles, useColors } from "@/theme";

const MAX = 1000; // the website's limit for a comment

const initials = (name) =>
  (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

// A round picture, or two initials, like the website's comments.
function Face({ name, url }) {
  const styles = useStyles();
  if (url) return <Image source={{ uri: url }} style={styles.face} contentFit="cover" />;
  return (
    <View style={[styles.face, styles.faceEmpty]}>
      <Text style={styles.faceText}>{initials(name)}</Text>
    </View>
  );
}

function Comment({ comment, onOptions }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={[styles.comment, comment.pending && { opacity: 0.6 }]}>
      <Face name={comment.authorName} url={comment.avatarUrl} />
      <View style={{ flex: 1 }}>
        <View style={styles.bubbleRow}>
          <View style={styles.bubble}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{comment.authorName}</Text>
              {comment.byCreator ? (
                <View style={styles.tag}>
                  <Text style={styles.tagText}>{comment.byTeam ? "TEAM" : "CREATOR"}</Text>
                </View>
              ) : null}
            </View>
            <LinkText style={styles.body}>{comment.body}</LinkText>
          </View>
          {!comment.pending && (comment.canDelete || !comment.mine) ? (
            <Pressable onPress={onOptions} style={styles.more} hitSlop={6} accessibilityLabel="Comment options">
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.subtle} />
            </Pressable>
          ) : null}
        </View>
        <Text style={styles.time}>{comment.pending ? "Sending…" : timeAgo(comment.createdAt)}</Text>
      </View>
    </View>
  );
}

// A post on its own page, then its comments (oldest first, styled like the website's), and the box to add one at the
// bottom of the screen.
export default function PostScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  const router = useRouter();
  const hidden = useHiddenAuthors();
  const [post, setPost] = useState(null);
  const [error, setError] = useState("");
  const [comments, setComments] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState("");
  const mod = useModeration();
  const scroller = useRef(null);

  const load = useCallback(async () => {
    setError("");
    const [p, c] = await Promise.all([api.post(id), api.comments(id)]);
    if (!p.ok) return setError(p.data?.error ?? "Something went wrong.");
    setPost(p.data.post);
    if (c.ok) {
      setComments(c.data.comments);
      setHasMore(c.data.hasMore);
    } else setComments([]);
  }, [id]);

  useEffect(() => {
    load();
    api.viewPost(id);
  }, [load, id]);

  const patch = (change) => setPost((p) => ({ ...p, ...change }));

  async function more() {
    const res = await api.comments(id, comments.length);
    if (res.ok) {
      setComments((list) => [...list, ...res.data.comments.filter((c) => !list.some((x) => x.id === c.id))]);
      setHasMore(res.data.hasMore);
    }
  }

  // The comment shows at once, faded with "Sending…", while it goes to the server; if that fails it is taken out and
  // the text goes back in the box.
  async function send() {
    const body = text.trim();
    if (!body) return;
    const temp = { id: `pending-${Date.now()}`, authorName: user?.name || user?.email, avatarUrl: user?.avatarUrl, body, createdAt: new Date().toISOString(), mine: true, pending: true };
    setText("");
    setComments((list) => [...(list ?? []), temp]);
    setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 50);
    const res = await api.addComment(id, body);
    if (res.ok) {
      // Reload the list so the new comment shows with its name and picture, as the server has it.
      const c = await api.comments(id);
      if (c.ok) {
        setComments(c.data.comments);
        setHasMore(c.data.hasMore);
      } else setComments((list) => list.map((x) => (x.id === temp.id ? { ...x, pending: false } : x)));
      patch({ comments: res.data.comments });
      postChanged({ id, comments: res.data.comments });
    } else {
      setComments((list) => list.filter((x) => x.id !== temp.id));
      setText((now) => now || body);
      Alert.alert("Could not post", res.data?.error ?? "Please try again.");
    }
  }

  // After blocking the post's author there is nothing left to show here.
  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // The comment's ⋯ menu: delete your own; report someone else's, or block them.
  function options(comment) {
    const first = comment.authorName?.split(" ")[0] || "person";
    const options = [];
    if (comment.canDelete) options.push({ label: "Delete comment", icon: "trash-outline", danger: true, onPress: () => remove(comment) });
    if (!comment.mine) options.push({ label: "Report comment", icon: "flag-outline", onPress: () => mod.report({ kind: "COMMENT", targetId: comment.id }) });
    if (!comment.mine && !comment.byCreator && comment.authorId) {
      options.push({
        label: `Block ${first}`,
        icon: "ban-outline",
        danger: true,
        onPress: () => mod.block({ id: comment.authorId, name: comment.authorName, avatarUrl: comment.avatarUrl }, () => setComments((list) => list.filter((c) => c.authorId !== comment.authorId))),
      });
    }
    if (!comment.mine && comment.byCreator) {
      options.push({ label: `Block ${first}`, icon: "ban-outline", danger: true, onPress: () => mod.block(...schoolBlock({ name: comment.authorName, avatarUrl: comment.avatarUrl }, leave)) });
    }
    mod.menu({ title: comment.authorName, subtitle: comment.body.length > 60 ? `${comment.body.slice(0, 57)}…` : comment.body, avatar: { name: comment.authorName, url: comment.avatarUrl }, options });
  }

  function remove(comment) {
    mod.confirm({
      title: "Delete comment?",
      message: "It will be removed from the post for everyone. This can't be undone.",
      action: "Delete",
      onConfirm: async () => {
        const res = await api.deleteComment(comment.id);
        if (!res.ok) return { error: res.data?.error ?? "Could not delete. Please try again." };
        setComments((list) => list.filter((c) => c.id !== comment.id));
        patch({ comments: res.data.comments });
        postChanged({ id, comments: res.data.comments });
      },
    });
  }


  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["bottom"]}>
      <TopBar title="Post" />
      {!post && !error ? (
        <PostSkeleton />
      ) : !post ? (
        <View style={styles.center}>
          <Text style={styles.muted}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView ref={scroller} contentContainerStyle={{ padding: 12 }} keyboardShouldPersistTaps="handled">
            <PostCard post={post} full onLike={() => toggleLike(post, patch)} onBlocked={leave} />
            <Text style={styles.heading}>Comments{post.comments ? ` (${post.comments})` : ""}</Text>
            {post.commentsOff ? <Text style={[styles.muted, { marginBottom: 12 }]}>Comments are turned off for this post.</Text> : null}
            {comments === null ? (
              <Text style={styles.muted}>Loading comments…</Text>
            ) : comments.length === 0 ? (
              post.commentsOff ? null : <Text style={styles.muted}>No comments yet. Be the first to comment.</Text>
            ) : (
              <View style={styles.list}>
                {comments.filter((c) => !(c.byCreator && hidden.includes(c.authorName))).map((c) => (
                  <Comment key={c.id} comment={c} onOptions={() => options(c)} />
                ))}
              </View>
            )}
            {hasMore ? (
              <Text style={styles.loadMore} onPress={more}>
                Show more comments
              </Text>
            ) : null}
          </ScrollView>
          {post.commentsOff ? null : (
            <View style={styles.bar}>
              <View style={styles.form}>
                <Face name={user?.name || user?.email} url={user?.avatarUrl} />
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder="Add a comment…"
                  placeholderTextColor={colors.subtle}
                  maxLength={MAX}
                  multiline
                  style={styles.input}
                  accessibilityLabel="Add a comment"
                />
                <Pressable onPress={send} disabled={!text.trim()} style={[styles.send, !text.trim() && { opacity: 0.4 }]} accessibilityLabel="Send comment">
                  <Ionicons name="paper-plane-outline" size={22} color={colors.textSoft} />
                </Pressable>
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      )}
      {mod.sheets}
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  muted: { fontSize: 14, color: colors.subtle },
  heading: { marginTop: 16, marginBottom: 12, paddingHorizontal: 2, fontSize: 16, fontWeight: "700", color: colors.text },
  form: { flexDirection: "row", alignItems: "center", gap: 12 },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, backgroundColor: colors.fill, paddingHorizontal: 18, paddingTop: 11, paddingBottom: 11, fontSize: 16, color: colors.text },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  face: { width: 36, height: 36, borderRadius: 18 },
  faceEmpty: { backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" },
  faceText: { fontSize: 12, fontWeight: "600", color: colors.brand700 },
  list: { gap: 16 },
  bar: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card },
  comment: { flexDirection: "row", gap: 12 },
  bubbleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  bubble: { flexShrink: 1, maxWidth: "85%", backgroundColor: colors.bubble, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10 },
  nameRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8 },
  name: { fontSize: 15, fontWeight: "600", color: colors.text },
  tag: { backgroundColor: colors.brand600, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  tagText: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5, color: colors.onBrand },
  body: { fontSize: 15, lineHeight: 21, color: colors.text },
  more: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  time: { marginTop: 4, paddingLeft: 8, fontSize: 12, fontWeight: "600", color: colors.subtle },
  loadMore: { marginTop: 12, fontSize: 14, fontWeight: "600", color: colors.brand600 },
}));
