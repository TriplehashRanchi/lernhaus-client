import { useState } from "react";
import { Pressable, Share, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/Text";
import { Avatar } from "@/components/community/Avatar";
import { LinkText } from "@/components/community/LinkText";
import { PostImages } from "@/components/community/PostImages";
import { SITE_URL } from "@/lib/config";
import { schoolBlock } from "@/lib/hidden-authors";
import { timeAgo } from "@/lib/time";
import { useModeration } from "@/components/community/ReportSheet";
import { createStyles, useColors } from "@/theme";

const LINES = 3; // a long post shows this many lines in the feed, with "See more"

function Body({ text, full }) {
  const styles = useStyles();
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const clip = !full && !open;
  return (
    <View>
      <LinkText style={styles.body} numberOfLines={clip ? LINES : undefined} onTextLayout={clip ? (e) => setLong(e.nativeEvent.lines.length >= LINES) : undefined}>
        {text}
      </LinkText>
      {!full && long ? (
        <Text style={styles.more} onPress={() => setOpen((v) => !v)}>
          {open ? "See less" : "See more"}
        </Text>
      ) : null}
    </View>
  );
}

// The original post inside a repost.
function Repost({ repost }) {
  const styles = useStyles();
  if (repost.missing) {
    return (
      <View style={styles.repost}>
        <Text style={styles.missing}>The original post was deleted.</Text>
      </View>
    );
  }
  return (
    <View style={styles.repost}>
      <View style={styles.row}>
        <Avatar name={repost.author.name} url={repost.author.avatarUrl} size={26} />
        <Text style={styles.repostName} numberOfLines={1}>
          {repost.author.name}
        </Text>
        <Text style={styles.time}>· {timeAgo(repost.publishAt)}</Text>
      </View>
      <Body text={repost.body} />
      <PostImages images={repost.images} />
    </View>
  );
}

// Shares the post's own page on the website through the phone's share sheet (WhatsApp, Facebook, copy link, …), like
// the website's Share menu. Only students of the school can open it; anyone else is asked to sign in.
function share(post) {
  const url = `${SITE_URL}/learn/community/${post.id}`;
  const text = post.body ? (post.body.length > 120 ? `${post.body.slice(0, 117)}…` : post.body) : "";
  Share.share({ message: text ? `${text}\n\n${url}` : url }).catch(() => {});
}

// One post in the community: who wrote it and when, its text and pictures, and the like and comment buttons.
// `full` shows the whole text (the post's own page); `onOpen` opens that page; `onBlocked` runs after the author is blocked.
export function PostCard({ post, full = false, onOpen, onLike, onBlocked }) {
  const colors = useColors();
  const styles = useStyles();
  const mod = useModeration();
  const options = () =>
    mod.menu({
      title: post.author.name,
      subtitle: "Post",
      avatar: { name: post.author.name, url: post.author.avatarUrl },
      options: [
        { label: "Report post", icon: "flag-outline", danger: true, onPress: () => mod.report({ kind: "POST", targetId: post.id }) },
        {
          label: `Block ${post.author.name?.split(" ")[0] || "author"}`,
          icon: "ban-outline",
          danger: true,
          onPress: () => mod.block(...schoolBlock(post.author, onBlocked)),
        },
      ],
    });
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Avatar name={post.author.name} url={post.author.avatarUrl} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {post.author.name}
          </Text>
          <Text style={styles.time} numberOfLines={1}>
            {timeAgo(post.publishAt)}
            {post.editedAt ? " · Edited" : ""}
            {post.channel ? ` · ${post.channel.emoji || "💬"} ${post.channel.name}` : ""}
          </Text>
        </View>
        {post.pinned ? (
          <View style={styles.pin}>
            <Ionicons name="pin" size={12} color={colors.brand700} />
            <Text style={styles.pinText}>Pinned</Text>
          </View>
        ) : null}
        <Pressable onPress={options} hitSlop={10} style={styles.more} accessibilityRole="button" accessibilityLabel="Post options">
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.subtle} />
        </Pressable>
      </View>
      {mod.sheets}

      <Pressable onPress={onOpen} disabled={!onOpen} style={{ gap: 10 }}>
        <Body text={post.body} full={full} />
        <PostImages images={post.images} />
        {post.repost ? <Repost repost={post.repost} /> : null}
      </Pressable>

      <View style={styles.actions}>
        <Pressable onPress={onLike} style={styles.action} hitSlop={6} accessibilityRole="button" accessibilityLabel={post.likedByMe ? "Unlike" : "Like"}>
          <Ionicons name={post.likedByMe ? "heart" : "heart-outline"} size={21} color={post.likedByMe ? colors.brand600 : colors.subtle} />
          <Text style={[styles.count, post.likedByMe && { color: colors.brand600 }]}>{post.likes}</Text>
        </Pressable>
        <Pressable onPress={onOpen} disabled={!onOpen} style={styles.action} hitSlop={6} accessibilityRole="button" accessibilityLabel="Comments">
          <Ionicons name="chatbubble-outline" size={19} color={colors.subtle} />
          <Text style={styles.count}>{post.commentsOff ? "Off" : post.comments}</Text>
        </Pressable>
        <Pressable onPress={() => share(post)} style={styles.action} hitSlop={6} accessibilityRole="button" accessibilityLabel="Share">
          <Ionicons name="share-social-outline" size={19} color={colors.subtle} />
          <Text style={styles.count}>Share</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <View style={styles.action}>
          <Ionicons name="eye-outline" size={18} color={colors.subtle} />
          <Text style={styles.count}>{post.views}</Text>
        </View>
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  more: { width: 32, height: 32, alignItems: "center", justifyContent: "center", marginRight: -6 },
  card: { backgroundColor: colors.card, borderRadius: 8, padding: 14, gap: 12, boxShadow: colors.cardShadow },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 15, fontWeight: "600", color: colors.text },
  time: { fontSize: 12.5, color: colors.subtle, marginTop: 1 },
  pin: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: colors.brand50, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  pinText: { fontSize: 11.5, fontWeight: "600", color: colors.brand700 },
  body: { fontSize: 15, lineHeight: 22, color: colors.text },
  more: { marginTop: 4, fontSize: 14, fontWeight: "600", color: colors.brand600 },
  repost: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, gap: 8 },
  repostName: { flexShrink: 1, fontSize: 14, fontWeight: "600", color: colors.text },
  missing: { fontSize: 14, color: colors.subtle, fontStyle: "italic" },
  actions: { flexDirection: "row", alignItems: "center", gap: 18, paddingTop: 2 },
  action: { flexDirection: "row", alignItems: "center", gap: 5 },
  count: { fontSize: 14, color: colors.subtle, fontWeight: "500" },
}));
