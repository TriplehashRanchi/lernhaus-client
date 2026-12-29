import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { Text, TextInput } from "@/components/Text";
import { ChatSkeleton } from "@/components/Skeleton";
import { Avatar } from "@/components/community/Avatar";
import { LinkText } from "@/components/community/LinkText";
import { Viewer } from "@/components/community/PostImages";
import { AttachSheet } from "@/components/community/AttachSheet";
import { useModeration } from "@/components/community/ReportSheet";
import { VideoModal } from "@/components/community/VideoModal";
import { SendPreview } from "@/components/community/SendPreview";
import { AudioMessage } from "@/components/community/AudioMessage";
import { VideoTile } from "@/components/community/VideoTile";
import { api } from "@/lib/api";
import { schoolBlock, useHiddenAuthors } from "@/lib/hidden-authors";
import { useLiveSignal } from "@/lib/live";
import { BlockedNote } from "@/components/community/BlockedNote";
import { createStyles, useColors } from "@/theme";

const MAX = 2000; // the website's limit for a message
const EVERY = 15000; // besides the live signal, an open chat checks this often, in case the connection drops

const clock = (at) =>
  new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const dayOf = (at) => new Date(at).toDateString();
function dayLabel(at) {
  const d = new Date(at);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: d.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
}
function fileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Merges a fresh page of messages into the list by id (new ones added, changed and deleted ones replaced), oldest first.
function merge(list, fresh) {
  const byId = new Map(list.map((m) => [m.id, m]));
  for (const m of fresh) {
    // A file this phone just sent keeps showing from the phone's copy, and keeps its place in the list, so it does not
    // flash while the server's copy loads.
    const prev = byId.get(m.id);
    byId.set(
      m.id,
      prev?.localUrl && m.attachment && !m.deleted
        ? { ...m, key: prev.key, localUrl: prev.localUrl, attachment: { ...m.attachment, url: prev.localUrl } }
        : prev?.key
          ? { ...m, key: prev.key }
          : m,
    );
  }
  return [...byId.values()].sort(
    (a, b) => new Date(a.at) - new Date(b.at) || (a.id < b.id ? -1 : 1),
  );
}

const MEDIA_W = 230; // the width of a photo or video in a message

// A photo at its own shape (between fairly wide and fairly tall), filling the bubble's width.
function ChatPhoto({ url, name, onPress, onLongPress }) {
  const styles = useStyles();
  const [ratio, setRatio] = useState(1); // height / width, once loaded
  const h = Math.round(MEDIA_W * Math.min(1.35, Math.max(0.55, ratio)));
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={300} accessibilityLabel={`Picture ${name}`}>
      <Image
        source={{ uri: url }}
        style={[styles.media, { height: h }]}
        contentFit="cover"
        transition={150}
        onLoad={(e) => e.source?.width && setRatio(e.source.height / e.source.width)}
      />
    </Pressable>
  );
}

function Attachment({ file, mine, onImage, onVideo, onLongPress }) {
  const colors = useColors();
  const styles = useStyles();
  if (file.isImage && file.url) return <ChatPhoto url={file.url} name={file.name} onPress={onImage} onLongPress={onLongPress} />;
  if (file.kind === "video" && file.url) {
    return <VideoTile url={file.url} width={MEDIA_W} label={[file.name, fileSize(file.size)].filter(Boolean).join(" · ")} onPress={() => onVideo(file.url)} onLongPress={onLongPress} />;
  }
  if (file.kind === "audio" && file.url) return <AudioMessage url={file.url} name={file.name} mine={mine} onLongPress={onLongPress} />;
  const icon = file.kind === "audio" ? "musical-notes-outline" : "document-text-outline";
  return (
    <Pressable onPress={() => /^https?:/.test(file.url ?? "") && WebBrowser.openBrowserAsync(file.url)} onLongPress={onLongPress} delayLongPress={300} style={[styles.file, mine && styles.fileMine]} accessibilityLabel={`Open ${file.name}`}>
      <Ionicons name={icon} size={22} color={mine ? colors.onBrand : colors.brand600} />
      <View style={{ flexShrink: 1 }}>
        <Text style={[styles.fileName, mine && { color: colors.onBrand }]} numberOfLines={1}>
          {file.name}
        </Text>
        <Text style={[styles.fileSize, mine && { color: "rgba(255,255,255,0.8)" }]}>{fileSize(file.size)}</Text>
      </View>
    </Pressable>
  );
}

function Message({ m, showName, showDay, onLongPress, onImage, onVideo, onRetry, highlight }) {
  const colors = useColors();
  const styles = useStyles();
  const failed = m.status === "failed";
  // A photo or video sits in a thin frame of the bubble's colour, the text and time with their usual space.
  const media = !m.deleted && (m.attachment?.isImage || m.attachment?.kind === "video") && m.attachment?.url;
  const pad = media ? { paddingHorizontal: 8 } : null;
  return (
    <View>
      {showDay ? <Text style={styles.day}>{dayLabel(m.at)}</Text> : null}
      <View style={[styles.line, m.mine && styles.lineMine, highlight && styles.lineFlash]}>
        {!m.mine ? (
          <View style={{ width: 30 }}>
            {showName ? (
              <Avatar name={m.sender.name} url={m.sender.avatarUrl} size={30} />
            ) : null}
          </View>
        ) : null}
        <Pressable
          onLongPress={onLongPress}
          onPress={failed ? onRetry : undefined}
          delayLongPress={300}
          style={[
            styles.bubble,
            m.mine ? styles.mine : styles.theirs,
            m.deleted && styles.deletedBubble,
            media && styles.bubbleMedia,
          ]}
        >
          {showName && !m.mine ? (
            <View style={[styles.nameRow, pad, media && { paddingTop: 4 }]}>
              <Text style={styles.name} numberOfLines={1}>
                {m.sender.name}
              </Text>
              {m.sender.isCreator ? (
                <View style={styles.tag}>
                  <Text style={styles.tagText}>
                    {m.sender.isTeam ? "Team" : "Creator"}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {m.deleted ? (
            <Text
              style={[
                styles.deletedText,
                m.mine && { color: "rgba(255,255,255,0.85)" },
              ]}
            >
              Message deleted
            </Text>
          ) : (
            <>
              {m.attachment ? (
                <View style={m.status === "sending" && m.attachment.kind !== "audio" ? { opacity: 0.75 } : null}>
                  <Attachment file={m.attachment} mine={m.mine} onImage={onImage} onVideo={onVideo} onLongPress={onLongPress} />
                </View>
              ) : null}
              {m.body ? (
                <LinkText selectable={false} style={[styles.text, pad, m.mine && { color: colors.onBrand }]}>
                  {m.body}
                </LinkText>
              ) : null}
            </>
          )}
          <View style={[styles.metaRow, pad]}>
            {failed ? (
              <>
                <Ionicons name="alert-circle" size={13} color="#fecaca" />
                <Text style={[styles.meta, { color: "#fecaca" }]}>Not sent · Tap to retry</Text>
              </>
            ) : (
              <>
                <Text style={[styles.meta, m.mine && { color: "rgba(255,255,255,0.8)" }]}>
                  {m.edited ? "Edited · " : ""}
                  {clock(m.at)}
                </Text>
                {m.status === "sending" ? (
                  <Ionicons name="time-outline" size={12} color="rgba(255,255,255,0.8)" />
                ) : null}
              </>
            )}
          </View>
        </Pressable>
        {!m.mine && !m.deleted ? (
          <Pressable onPress={onLongPress} style={styles.more} hitSlop={8} accessibilityRole="button" accessibilityLabel="Message options: report or block">
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.subtle} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// A chat: the conversation with the school (scope "dm") or a channel's group chat (scope "channel"). New messages show
// up live; older ones load when scrolling up. Long-press your own message to edit or delete it; the ⋯ beside
// someone else's (or a long press) reports it or blocks them.
// `header` shows the top bar with the back arrow and the chat's name (the chat's own screen); without it the chat fits
// inside another page (a channel's Messages tab).
// `bottomSpace`: room to leave under the box to type in, when the chat sits above the floating tab bar.
export function ChatRoom({ scope, id, header = true, bottomSpace = 0 }) {
  // The header reaches up behind the status bar, so the top of the phone is one bar in the header's colour.
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const [messages, setMessages] = useState(null);
  const [room, setRoom] = useState(null); // { canWrite }
  const [title, setTitle] = useState(null);
  const [pins, setPins] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(null); // the message being edited
  const [sending, setSending] = useState(false);
  const [viewing, setViewing] = useState(null); // a picture open full screen
  const mod = useModeration();
  const loadingOlder = useRef(false);
  const loaded = useRef(false);
  const inflight = useRef(0); // messages being sent right now
  const listRef = useRef(null);
  const jumpTarget = useRef(null); // a pinned message to scroll to once it is in the list
  const [flash, setFlash] = useState(null); // the message just jumped to, highlighted for a moment
  const [pinAt, setPinAt] = useState(0); // which pinned message the bar shows (taps go through them in turn)

  // The newest page, merged into what is on screen (so edits and deletes show too).
  const refresh = useCallback(async () => {
    const res = await api.messages(scope, id);
    if (!res.ok) {
      if (!loaded.current) setError(res.data?.error ?? "Something went wrong.");
      return;
    }
    setError("");
    setRoom(res.data.room);
    setTitle(res.data.title);
    setPins(res.data.pins ?? []);
    if (!loaded.current) setHasMore(res.data.hasMore);
    loaded.current = true;
    // While this phone is sending, its own new messages arrive through the send itself (in place of the copy on screen).
    setMessages((list) =>
      merge(
        list ?? [],
        res.data.messages.filter((m) => !(inflight.current && m.mine && !(list ?? []).some((x) => x.id === m.id))),
      ),
    );
    api.markRead(scope, id);
  }, [scope, id]);

  // Live: reloads when the chat gets a signal (a message sent, edited or deleted), while the chat is on screen.
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      refresh();
      return () => setFocused(false);
    }, [refresh]),
  );
  useLiveSignal([`chat-${scope}-${id}`], refresh, {
    everyMs: EVERY,
    enabled: focused,
  });

  // Scrolls the chat to a message, loading older pages first when it is further up, then highlights it.
  async function jumpTo(messageId) {
    jumpTarget.current = messageId;
    let list = messages ?? [];
    let more = hasMore;
    for (let i = 0; i < 20 && more && list.length && !list.some((m) => m.id === messageId); i++) {
      const res = await api.messages(scope, id, { before: list[0].id });
      if (!res.ok) break;
      list = merge(list, res.data.messages);
      more = res.data.hasMore;
    }
    if (list !== messages) {
      setMessages((cur) => merge(cur ?? [], list));
      setHasMore(more);
    } else scrollToTarget(rows);
  }

  function scrollToTarget(currentRows) {
    const messageId = jumpTarget.current;
    if (!messageId) return;
    const index = currentRows.findIndex((m) => m.id === messageId);
    if (index < 0) return;
    jumpTarget.current = null;
    listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
    setFlash(messageId);
    setTimeout(() => setFlash((f) => (f === messageId ? null : f)), 1800);
  }

  async function older() {
    if (!hasMore || loadingOlder.current || !messages?.length) return;
    loadingOlder.current = true;
    const res = await api.messages(scope, id, { before: messages[0].id });
    if (res.ok) {
      setMessages((list) => merge(list, res.data.messages));
      setHasMore(res.data.hasMore);
    }
    loadingOlder.current = false;
  }

  // Uploads (when there is a file) and sends a message already shown in the chat, then swaps it for the server's copy.
  // If it fails, the message stays with "Not sent · Tap to retry".
  async function deliver(local) {
    const patch = (change) =>
      setMessages((list) => (list ?? []).map((x) => (x.id === local.id ? { ...x, ...change } : x)));
    patch({ status: "sending" });
    inflight.current += 1;
    let res;
    try {
      let attachment;
      if (local.file) {
        const up = await api.uploadChatFile(scope, id, local.file);
        if (!up.ok) return patch({ status: "failed" });
        attachment = up.attachment;
      }
      res = await api.sendMessage(scope, id, local.body, attachment);
      if (!res.ok) return patch({ status: "failed" });
    } finally {
      inflight.current -= 1;
    }
    const real = { ...res.data.message, key: local.id, localUrl: local.file?.uri };
    if (real.attachment && local.file) real.attachment = { ...real.attachment, url: local.file.uri };
    setMessages((list) => merge((list ?? []).filter((x) => x.id !== local.id), [real]));
  }

  // Shows the message in the chat straight away (a small clock until it is sent) and sends it in the background.
  async function send() {
    const body = text.trim();
    if ((!body && !pending) || sending) return;
    if (editing) {
      setSending(true);
      const res = await api.editMessage(editing.id, body);
      if (res.ok) {
        setMessages((list) => merge(list, [res.data.message]));
        setEditing(null);
        setText("");
      } else Alert.alert("Could not save", res.data?.error ?? "Please try again.");
      return setSending(false);
    }
    const file = pending;
    const me = messages?.findLast?.((m) => m.mine)?.sender ?? { id: "me", name: "" };
    const local = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mine: true,
      local: true,
      status: "sending",
      body,
      at: new Date().toISOString(),
      sender: me,
      file,
      localUrl: file?.uri,
      attachment: file
        ? { url: file.uri, name: file.name, size: file.size, kind: file.kind, isImage: file.kind === "image" }
        : null,
    };
    setMessages((list) => [...(list ?? []), local]);
    setText("");
    setPending(null);
    deliver(local);
  }

  // A message that did not send: try again, or take it away.
  function retry(m) {
    const preview = m.body || (m.file ? m.file.name : "");
    mod.menu({
      title: "Message not sent",
      subtitle: preview.length > 60 ? `${preview.slice(0, 57)}…` : preview,
      options: [
        { label: "Try again", icon: "refresh-outline", onPress: () => deliver(m) },
        { label: "Remove", icon: "trash-outline", danger: true, onPress: () => setMessages((list) => list.filter((x) => x.id !== m.id)) },
      ],
    });
  }

  // A photo or video from the gallery. The name must end in a type the website accepts (png, jpg, webp, mp4, mov, webm).
  async function pickMedia() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 0.8 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    const video = a.type === "video";
    const ok = video ? /\.(mp4|mov|webm)$/i : /\.(png|jpe?g|webp)$/i;
    let name = a.fileName && ok.test(a.fileName) ? a.fileName : null;
    if (!name) {
      const sub = (a.mimeType?.split("/")[1] ?? "").toLowerCase();
      const ext = video ? (sub === "quicktime" ? "mov" : sub === "webm" ? "webm" : "mp4") : sub === "png" || sub === "webp" ? sub : "jpg";
      name = `${video ? "video" : "photo"}-${Date.now()}.${ext}`;
    }
    setPending({ uri: a.uri, name, size: a.fileSize ?? 0, kind: video ? "video" : "image" });
  }

  // A document or an audio file from the phone's files.
  async function pickFile(type) {
    const res = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setPending({ uri: a.uri, name: a.name, size: a.size ?? 0, kind: type.startsWith("audio") ? "audio" : "file" });
  }

  const [attaching, setAttaching] = useState(false);
  const [pending, setPending] = useState(null); // the picked file, shown above the box until it is sent: { uri, name, size, kind }
  const [playing, setPlaying] = useState(null); // a video playing full screen
  const attach = () => setAttaching(true);
  const onAttach = useCallback((id) => {
    if (id === "media") pickMedia();
    else if (id === "audio") pickFile("audio/*");
    else pickFile("*/*");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Someone else's message: report it, or block who wrote it.
  function othersActions(m) {
    const first = m.sender.name?.split(" ")[0] || "person";
    const options = [];
    if (m.body) options.push({ label: "Copy text", icon: "copy-outline", onPress: () => Clipboard.setStringAsync(m.body) });
    options.push({ label: "Report message", icon: "flag-outline", onPress: () => mod.report({ kind: "MESSAGE", targetId: m.id }) });
    if (!m.sender.isCreator) {
      options.push({
        label: `Block ${first}`,
        icon: "ban-outline",
        danger: true,
        onPress: () => mod.block({ id: m.sender.id, name: m.sender.name, avatarUrl: m.sender.avatarUrl }, () => setMessages((list) => (list ?? []).filter((x) => x.sender.id !== m.sender.id))),
      });
    } else {
      options.push({ label: `Block ${first}`, icon: "ban-outline", danger: true, onPress: () => mod.block(...schoolBlock(m.sender)) });
    }
    const preview = m.body || (m.attachment ? m.attachment.name : "");
    mod.menu({ title: m.sender.name || "Message", subtitle: preview.length > 60 ? `${preview.slice(0, 57)}…` : preview, avatar: { name: m.sender.name, url: m.sender.avatarUrl }, options });
  }

  function actions(m) {
    if (m.deleted) return;
    if (!m.mine) return othersActions(m);
    const preview = m.body || (m.attachment ? m.attachment.name : "");
    const options = [];
    if (m.body) options.push({ label: "Copy text", icon: "copy-outline", onPress: () => Clipboard.setStringAsync(m.body) });
    if (m.body || !m.attachment) {
      options.push({
        label: "Edit message",
        icon: "create-outline",
        onPress: () => {
          setEditing(m);
          setText(m.body);
        },
      });
    }
    options.push({
      label: "Delete message",
      icon: "trash-outline",
      danger: true,
      onPress: () =>
        mod.confirm({
          title: "Delete message?",
          message: "It will be removed for everyone in this chat. This can't be undone.",
          action: "Delete",
          onConfirm: async () => {
            const res = await api.deleteMessage(m.id);
            if (!res.ok) return { error: res.data?.error ?? "Could not delete. Please try again." };
            setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, deleted: true, body: "", attachment: null, pinned: false } : x)));
          },
        }),
    });
    mod.menu({ title: "Your message", subtitle: preview.length > 60 ? `${preview.slice(0, 57)}…` : preview, options });
  }


  // The list is drawn upside down (newest at the bottom, next to the box), so it is given newest first.
  // Messages of blocked school people are left out, with a line to unblock them.
  const hidden = useHiddenAuthors();
  const isHidden = (sender) => sender.isCreator && hidden.includes(sender.name);
  const blockedHere = hidden.filter((name) => messages?.some((m) => m.sender.isCreator && m.sender.name === name));
  const newestFirst = () => (messages ?? []).filter((m) => m.mine || !isHidden(m.sender)).reverse();
  const rows = newestFirst();
  // After older messages were loaded for a jump, scroll once they are on screen.
  useEffect(() => {
    if (jumpTarget.current) requestAnimationFrame(() => scrollToTarget(newestFirst()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);
  const shownPins = pins.filter((p) => !(p.isCreator && hidden.includes(p.name)));
  const pin = shownPins.length ? shownPins[pinAt % shownPins.length] : null;
  function tapPin() {
    if (!pin) return;
    jumpTo(pin.id);
    setPinAt((n) => (n + 1) % shownPins.length);
  }
  const photos = (messages ?? [])
    .filter((m) => !m.deleted && m.attachment?.isImage && m.attachment.url)
    .map((m) => ({ id: m.id, url: m.attachment.url }));

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.surface, paddingBottom: bottomSpace }}
      edges={header ? ["bottom"] : []}
    >
      {header ? (
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
            style={styles.back}
            hitSlop={8}
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={26} color={colors.text} />
          </Pressable>
          {title?.emoji && !title.avatarUrl ? (
            <Text style={{ fontSize: 24 }}>{title.emoji}</Text>
          ) : (
            <Avatar name={title?.name} url={title?.avatarUrl} size={36} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              {title?.name ?? ""}
            </Text>
            <Text style={styles.subtitle}>
              {scope === "dm" ? "Direct message" : "Channel chat"}
            </Text>
          </View>
        </View>
      ) : null}

      {pin ? (
        <Pressable onPress={tapPin} style={({ pressed }) => [styles.pin, pressed && { backgroundColor: colors.brand100 }]} accessibilityRole="button" accessibilityLabel="Go to the pinned message">
          <View style={styles.pinMark} />
          <View style={{ flex: 1 }}>
            <Text style={styles.pinLabel}>
              {shownPins.length > 1 ? `Pinned message ${(pinAt % shownPins.length) + 1} of ${shownPins.length}` : "Pinned message"}
            </Text>
            <Text style={styles.pinText} numberOfLines={1}>
              <Text style={{ fontWeight: "600" }}>{pin.name}: </Text>
              {pin.text}
            </Text>
          </View>
          <Ionicons name="pin" size={16} color={colors.brand600} />
        </Pressable>
      ) : null}

      {messages === null && !error ? (
        <ChatSkeleton />
      ) : messages === null ? (
        <View style={styles.center}>
          <Text style={styles.muted}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={refresh} />
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
        >
          {blockedHere.length ? (
            <View style={{ padding: 12, gap: 8 }}>
              <BlockedNote names={blockedHere} />
            </View>
          ) : null}
          {rows.length === 0 && blockedHere.length ? (
            <View style={{ flex: 1 }} />
          ) : rows.length === 0 ? (
            <View style={styles.center}>
              <Ionicons name="chatbubbles-outline" size={40} color={colors.faint} />
              <Text style={styles.muted}>
                {scope === "dm"
                  ? "Send a message. Your creator will answer here."
                  : "No messages yet. Say hello!"}
              </Text>
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={rows}
              inverted
              onScrollToIndexFailed={({ index, averageItemLength }) => {
                // Far away rows are not measured yet: get close first, then land on it.
                listRef.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
                setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true }), 150);
              }}
              keyExtractor={(m) => m.key ?? m.id}
              contentContainerStyle={{
                paddingHorizontal: 12,
                paddingVertical: 10,
                flexGrow: 1,
              }}
              keyboardShouldPersistTaps="handled"
              onEndReached={older}
              onEndReachedThreshold={0.3}
              renderItem={({ item, index }) => {
                const earlier = rows[index + 1]; // the message just above this one
                const showDay =
                  !earlier || dayOf(earlier.at) !== dayOf(item.at);
                const showName =
                  showDay || !earlier || earlier.sender.id !== item.sender.id;
                return (
                  <Message
                    onVideo={setPlaying}
                    m={item}
                    showName={showName}
                    showDay={showDay}
                    onLongPress={() => (item.local ? retry(item) : actions(item))}
                    onRetry={() => retry(item)}
                    highlight={flash === item.id}
                    onImage={() =>
                      setViewing(photos.findIndex((p) => p.id === item.id))
                    }
                  />
                );
              }}
            />
          )}

          {room && !room.canWrite ? (
            <View style={styles.readOnly}>
              <Ionicons name="lock-closed-outline" size={16} color={colors.subtle} />
              <Text style={styles.muted}>
                Only the creator can write in this chat.
              </Text>
            </View>
          ) : (
            <View>
              {editing ? (
                <View style={styles.editing}>
                  <Ionicons
                    name="create-outline"
                    size={16}
                    color={colors.brand700}
                  />
                  <Text style={styles.editingText}>Editing message</Text>
                  <Pressable
                    onPress={() => {
                      setEditing(null);
                      setText("");
                    }}
                    hitSlop={8}
                    accessibilityLabel="Stop editing"
                  >
                    <Ionicons name="close" size={20} color={colors.subtle} />
                  </Pressable>
                </View>
              ) : null}
              <View style={styles.composer}>
                {!editing ? (
                  <Pressable
                    onPress={attach}
                    disabled={sending}
                    style={styles.attach}
                    hitSlop={6}
                    accessibilityLabel="Send a photo or file"
                  >
                    <Ionicons name="add" size={28} color={colors.textSoft} />
                  </Pressable>
                ) : null}
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder="Write a message…"
                  placeholderTextColor={colors.subtle}
                  multiline
                  maxLength={MAX}
                  style={styles.input}
                />
                <Pressable
                  onPress={send}
                  disabled={(!text.trim() && !pending) || sending}
                  style={[
                    styles.send,
                    (!text.trim() && !pending) || sending ? { opacity: 0.4 } : null,
                  ]}
                  accessibilityLabel={editing ? "Save" : "Send"}
                >
                  <Ionicons
                    name={editing ? "checkmark" : "paper-plane-outline"}
                    size={22}
                    color={colors.textSoft}
                  />
                </Pressable>
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      )}

      <VideoModal url={playing} onClose={() => setPlaying(null)} />
      <SendPreview file={pending} caption={text} onCaption={setText} onSend={send} onCancel={() => setPending(null)} />
      <AttachSheet open={attaching} onClose={() => setAttaching(false)} onPick={onAttach} />
      {mod.sheets}
      <Viewer
        images={photos}
        start={viewing ?? -1}
        onClose={() => setViewing(null)}
      />
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: colors.card,
  },
  back: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 16, fontWeight: "600", color: colors.text },
  subtitle: { fontSize: 12, color: colors.subtle },
  pin: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.brand50,
    borderBottomWidth: 1,
    borderBottomColor: colors.brand100,
  },
  pinMark: { width: 3, alignSelf: "stretch", borderRadius: 2, backgroundColor: colors.brand600 },
  pinLabel: { fontSize: 12, fontWeight: "600", color: colors.brand700 },
  pinText: { fontSize: 13, color: colors.text, marginTop: 1 },
  lineFlash: { backgroundColor: "rgba(234, 88, 12, 0.12)", borderRadius: 12 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  muted: { fontSize: 14, color: colors.subtle, textAlign: "center" },
  day: {
    alignSelf: "center",
    marginVertical: 10,
    fontSize: 12,
    fontWeight: "600",
    color: colors.subtle,
    backgroundColor: colors.fill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: "hidden",
  },
  line: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 4 },
  lineMine: { justifyContent: "flex-end" },
  more: { width: 28, height: 28, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  bubble: {
    maxWidth: "78%",
    flexShrink: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  mine: { backgroundColor: colors.brand600, borderBottomRightRadius: 4 },
  theirs: { backgroundColor: colors.card, borderBottomLeftRadius: 4 },
  deletedBubble: { opacity: 0.75 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.brand700,
  },
  tag: {
    backgroundColor: colors.brand50,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tagText: { fontSize: 10.5, fontWeight: "600", color: colors.brand700 },
  text: { fontSize: 15, lineHeight: 21, color: colors.text },
  deletedText: { fontSize: 14, fontStyle: "italic", color: colors.subtle },
  meta: { fontSize: 11, color: colors.subtle },
  metaRow: { flexDirection: "row", alignItems: "center", alignSelf: "flex-end", gap: 3 },
  bubbleMedia: { paddingHorizontal: 4, paddingTop: 4, paddingBottom: 6 },
  media: { width: MEDIA_W, borderRadius: 8, backgroundColor: colors.fill },
  photo: {
    width: 220,
    height: 220,
    borderRadius: 8,
    backgroundColor: colors.fill,
  },
  file: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  fileMine: { backgroundColor: "rgba(255,255,255,0.18)" },
  fileName: { fontSize: 14, fontWeight: "600", color: colors.text },
  fileSize: { fontSize: 12, color: colors.subtle },
  readOnly: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 14,
    backgroundColor: colors.card,
  },
  editing: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.brand50,
  },
  editingText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.brand700,
  },
  composer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.card,
  },
  attach: {
    width: 36,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    backgroundColor: colors.fill,
    paddingHorizontal: 18,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 16,
    color: colors.text,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
}));
