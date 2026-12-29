import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Animated, BackHandler, FlatList, Pressable, ScrollView, View } from "react-native";
import { Refresh } from "@/components/Refresh";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useTabBarSpace } from "@/components/TabBar";
import { Button } from "@/components/Button";
import { FeedSkeleton, InboxSkeleton } from "@/components/Skeleton";
import { Text, TextInput } from "@/components/Text";
import { BlockedNote } from "@/components/community/BlockedNote";
import { PostCard } from "@/components/community/PostCard";
import { Sidebar } from "@/components/community/Sidebar";
import { api } from "@/lib/api";
import { myTopic, useLiveSignal } from "@/lib/live";
import { onPostChange, toggleLike } from "@/lib/community-events";
import { useHiddenAuthors } from "@/lib/hidden-authors";
import { Avatar } from "@/components/community/Avatar";
import { HeaderActions } from "@/components/HeaderActions";
import { ChatRoom } from "@/components/community/ChatRoom";
import { timeAgo } from "@/lib/time";
import { createStyles, useColors } from "@/theme";

// The posts of the feed or of one channel, a page at a time, newest first (pinned ones on top).
function Posts({ load, header, empty }) {
  const space = useTabBarSpace();
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const [posts, setPosts] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const loadingMore = useRef(false);
  const seen = useRef(new Set());
  const hidden = useHiddenAuthors();

  const first = useCallback(async () => {
    const res = await load(0);
    if (res.ok) {
      setPosts(res.data.posts);
      setHasMore(res.data.hasMore);
      setError("");
    } else setError(res.data?.error ?? "Something went wrong.");
  }, [load]);

  useEffect(() => {
    setPosts(null);
    setError("");
    first();
  }, [first]);

  // A like or comment on the post's own page shows here too.
  useEffect(() => onPostChange((change) => setPosts((list) => list?.map((p) => (p.id === change.id ? { ...p, ...change } : p)) ?? list)), []);

  async function more() {
    if (!hasMore || loadingMore.current || !posts) return;
    loadingMore.current = true;
    const res = await load(posts.length);
    if (res.ok) {
      setPosts((list) => {
        const have = new Set(list.map((p) => p.id));
        return [...list, ...res.data.posts.filter((p) => !have.has(p.id))];
      });
      setHasMore(res.data.hasMore);
    }
    loadingMore.current = false;
  }

  async function refresh() {
    setRefreshing(true);
    await first();
    setRefreshing(false);
  }

  const patch = (change) => setPosts((list) => list.map((p) => (p.id === change.id ? { ...p, ...change } : p)));

  // Counts a view the first time a post is on screen.
  const onViewable = useRef(({ viewableItems }) => {
    for (const { item } of viewableItems) {
      if (!item || seen.current.has(item.id)) continue;
      seen.current.add(item.id);
      api.viewPost(item.id);
    }
  }).current;

  if (posts === null && !error) return <FeedSkeleton />;
  if (posts === null)
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>{error}</Text>
        <View style={{ width: 200, marginTop: 16 }}>
          <Button title="Try again" onPress={first} />
        </View>
      </View>
    );

  // Posts by people blocked from a post's ⋯ menu are left out, with a line to unblock them.
  const shown = posts.filter((p) => !hidden.includes(p.author.name));

  return (
    <FlatList
      data={shown}
      keyExtractor={(p) => p.id}
      contentContainerStyle={{ padding: 12, paddingBottom: space + 12, gap: 12, flexGrow: 1 }}
      refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}
      ListHeaderComponent={
        hidden.length ? (
          <View style={{ gap: 12 }}>
            {header}
            <BlockedNote names={hidden} />
          </View>
        ) : (
          header
        )
      }
      onEndReached={more}
      onEndReachedThreshold={0.6}
      onViewableItemsChanged={onViewable}
      viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
      renderItem={({ item }) => <PostCard post={item} onOpen={() => router.push(`/post/${item.id}`)} onLike={() => toggleLike(item, patch)} />}
      ListEmptyComponent={
        hidden.length ? null : <View style={styles.center}>
          <Ionicons name="newspaper-outline" size={40} color={colors.faint} />
          <Text style={styles.emptyTitle}>No posts yet</Text>
          <Text style={styles.emptyText}>{empty}</Text>
        </View>
      }
    />
  );
}

// One channel's posts. `onInfo` gets the channel's details (such as how many people are in it).
function Channel({ id, onInfo }) {
  const load = useCallback(
    async (skip) => {
      const res = await api.channel(id, skip);
      if (res.ok && skip === 0) onInfo?.(res.data.channel);
      return res;
    },
    [id, onInfo]
  );
  return <Posts key={id} load={load} empty="Nothing has been posted in this channel yet." />;
}

function InboxRow({ icon, name, last, empty, unread, onPress }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.inboxRow, pressed && { backgroundColor: colors.surface }]}>
      {icon}
      <View style={{ flex: 1 }}>
        <View style={styles.inboxTop}>
          <Text style={[styles.inboxName, unread > 0 && { fontWeight: "700" }]} numberOfLines={1}>
            {name}
          </Text>
          {last ? <Text style={styles.inboxTime}>{timeAgo(last.at)}</Text> : null}
        </View>
        <View style={styles.inboxTop}>
          <Text style={[styles.inboxLast, unread > 0 && { color: colors.text, fontWeight: "600" }]} numberOfLines={1}>
            {last ? last.text : empty}
          </Text>
          {unread > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unread > 99 ? "99+" : unread}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

// The student's own live topic ("chat-user-<id>"), once known.
function useMyTopic() {
  const [topic, setTopic] = useState(null);
  useEffect(() => {
    myTopic().then(setTopic);
  }, []);
  return topic;
}

// Messages: the conversation with each school the student learns from, and the channel chats they are in.
function Inbox() {
  const space = useTabBarSpace();
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [opening, setOpening] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const load = useCallback(async () => {
    const res = await api.inbox();
    if (res.ok) {
      setData(res.data);
      setError("");
    } else setError(res.data?.error ?? "Something went wrong.");
  }, []);
  const me = useMyTopic();
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      load();
      return () => setFocused(false);
    }, [load])
  );
  // Live: a direct message comes on the student's own topic, a channel message on that channel's topic.
  useLiveSignal([me, ...(data?.channels ?? []).map((c) => `chat-channel-${c.id}`)], load, { everyMs: 30000, enabled: focused });

  // A school with no conversation yet: start it, then open it.
  async function openSchool(c) {
    if (c.id) return router.push(`/chat/dm/${c.id}`);
    if (opening) return;
    setOpening(true);
    const res = await api.openConversation(c.creatorId);
    setOpening(false);
    if (res.ok) router.push(`/chat/dm/${res.data.id}`);
    else Alert.alert("Could not open", res.data?.error ?? "Please try again.");
  }

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (!data && !error) return <InboxSkeleton />;
  if (!data)
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>{error}</Text>
        <View style={{ width: 200, marginTop: 16 }}>
          <Button title="Try again" onPress={load} />
        </View>
      </View>
    );

  // Everything in one list, newest first (a school with no messages yet goes last), like the website.
  const all = [...data.conversations.map((c) => ({ ...c, kind: "dm" })), ...data.channels].sort((x, y) => (y.last ? new Date(y.last.at) : 0) - (x.last ? new Date(x.last.at) : 0));
  const groups = [...new Set(data.channels.map((c) => c.groupName).filter(Boolean))];
  const chips = [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread" },
    { id: "channels", label: "Channels" },
    { id: "direct", label: "Direct" },
    ...groups.map((g) => ({ id: `group:${g}`, label: g })),
  ];
  const q = query.trim().toLowerCase();
  const shown = all.filter((item) => {
    if (q && !item.person.name.toLowerCase().includes(q)) return false;
    if (filter === "unread") return item.unread > 0;
    if (filter === "channels") return item.kind === "channel";
    if (filter === "direct") return item.kind === "dm";
    if (filter.startsWith("group:")) return item.groupName === filter.slice(6);
    return true;
  });

  return (
    <FlatList
      data={shown}
      keyExtractor={(item) => (item.kind === "dm" ? `dm-${item.creatorId}` : `ch-${item.id}`)}
      contentContainerStyle={{ paddingBottom: space + 8, flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}
      ListHeaderComponent={
        <View style={styles.inboxHead}>
          <View style={styles.search}>
            <Ionicons name="search" size={18} color={colors.faint} />
            <TextInput value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor={colors.faint} style={styles.searchInput} accessibilityLabel="Search messages" />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 12 }}>
            {chips.map((c) => (
              <Pressable key={c.id} onPress={() => setFilter(c.id)} style={[styles.chip, filter === c.id && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: filter === c.id }}>
                <Text style={[styles.chipText, filter === c.id && styles.chipTextOn]}>{c.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      }
      renderItem={({ item }) =>
        item.kind === "dm" ? (
          <InboxRow icon={<Avatar name={item.person.name} url={item.person.avatarUrl} size={46} />} name={item.person.name} last={item.last && { ...item.last, text: `${item.last.mine ? "You: " : ""}${item.last.text}` }} empty="Send a message" unread={item.unread} onPress={() => openSchool(item)} />
        ) : (
          <InboxRow
            icon={item.person.avatarUrl ? <Avatar name={item.person.name} url={item.person.avatarUrl} size={46} /> : <View style={styles.emojiIcon}><Text style={{ fontSize: 22 }}>{item.person.emoji || "💬"}</Text></View>}
            name={item.person.name}
            last={item.last}
            empty="No messages yet"
            unread={item.unread}
            onPress={() => router.push(`/chat/channel/${item.id}`)}
          />
        )
      }
      ListEmptyComponent={
        <View style={styles.center}>
          <Ionicons name="chatbubble-ellipses-outline" size={40} color={colors.faint} />
          <Text style={styles.emptyTitle}>{all.length ? "Nothing here" : "No messages yet"}</Text>
          <Text style={styles.emptyText}>{all.length ? "No chats match." : "Once you join a course, you can message your teacher here."}</Text>
        </View>
      }
    />
  );
}

const TAB_PAD = 10; // the space at the sides of the channel tabs
const TAB_GAP = 6; // between two tabs

// A channel's tabs (Feed, Messages), sharing the width. A light orange highlight slides to the chosen one, with the
// same spring as the bottom bar.
function ChannelTabs({ tabs, current, onPick, unread }) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  const slot = Math.max(0, tabs.findIndex((t) => t.id === current));
  const tabWidth = width ? (width - TAB_PAD * 2 - TAB_GAP * (tabs.length - 1)) / tabs.length : 0;
  const target = TAB_PAD + slot * (tabWidth + TAB_GAP);
  useEffect(() => {
    if (!tabWidth) return;
    if (!placed.current) {
      x.setValue(target); // first layout: put it in place without sliding
      placed.current = true;
      return;
    }
    Animated.spring(x, { toValue: target, friction: 8, tension: 70, useNativeDriver: true }).start();
  }, [target, tabWidth, x]);

  return (
    <View style={styles.tabs} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {tabWidth > 0 ? <Animated.View pointerEvents="none" style={[styles.tabHighlight, { width: tabWidth, transform: [{ translateX: x }] }]} /> : null}
      {tabs.map((t) => {
        const on = current === t.id;
        const count = t.id === "messages" && !on ? unread : 0;
        return (
          <Pressable key={t.id} onPress={() => onPick(t.id)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <Text style={[styles.tabText, on && styles.tabTextOn]}>{t.label}</Text>
            {count > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{count > 99 ? "99+" : count}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// The Community tab: a header with the menu button, and the feed or the chosen channel. The menu (sidebar) has the
// Feed, Messages and the channels, like the website.
export default function Community() {
  const space = useTabBarSpace();
  const colors = useColors();
  const styles = useStyles();
  const [where, setWhere] = useState({ kind: "feed" });
  const [channelInfo, setChannelInfo] = useState(null);
  const [tab, setTab] = useState("feed"); // in a channel: "feed" or "messages"
  const [menuOpen, setMenuOpen] = useState(false);
  const [menu, setMenu] = useState({ menus: null, unread: null });

  const loadMenu = useCallback(async () => {
    const res = await api.communityMenu();
    if (res.ok) setMenu(res.data);
  }, []);
  const me = useMyTopic();
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      loadMenu();
      return () => setFocused(false);
    }, [loadMenu])
  );
  // The unread numbers in the menu stay current: direct messages on the student's topic, channel chats on theirs.
  const chatChannels = (menu.menus ?? []).flatMap((m) => [...m.ungrouped, ...m.groups.flatMap((g) => g.channels)]).filter((c) => c.messagesOn);
  useLiveSignal([me, ...chatChannels.map((c) => `chat-channel-${c.id}`)], loadMenu, { everyMs: 45000, enabled: focused });

  const feed = useCallback((skip) => api.feed(skip), []);
  // Picking a channel opens its Feed tab, or Messages when it has no feed.
  const pick = (w) => {
    setWhere(w);
    if (w.kind === "channel") setTab(w.feedOn === false ? "messages" : "feed");
  };
  // A channel with only a chat has no feed to load its details with (such as the member count): ask for them.
  useEffect(() => {
    if (where.kind === "channel" && where.feedOn === false) api.channel(where.id).then((res) => res.ok && setChannelInfo(res.data.channel));
  }, [where]);
  // Android's back button: closes the menu, or leaves a channel or Messages for the Feed, before it leaves the app.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (menuOpen) {
          setMenuOpen(false);
          return true;
        }
        if (where.kind !== "feed") {
          setWhere({ kind: "feed" });
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [menuOpen, where.kind])
  );

  // A channel's chat takes the whole height, like a chat app: the bottom bar hides while it is open.
  const navigation = useNavigation();
  const chatOpen = where.kind === "channel" && tab === "messages" && Boolean(where.messagesOn);
  useEffect(() => {
    navigation.setOptions({ tabBarStyle: chatOpen ? { display: "none" } : undefined });
  }, [navigation, chatOpen]);
  const tabs = where.kind === "channel" ? [where.feedOn !== false && { id: "feed", label: "Feed" }, where.messagesOn && { id: "messages", label: "Messages" }].filter(Boolean) : [];
  const unreadTotal = (menu.unread?.dm ?? 0) + Object.values(menu.unread?.channels ?? {}).reduce((a, b) => a + b, 0);
  // The header reaches up behind the status bar, so the top of the phone is one bar in the header's colour.
  const insets = useSafeAreaInsets();
  const title = where.kind === "feed" ? "Feed" : where.kind === "messages" ? "Messages" : where.name;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={[]}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => setMenuOpen(true)} style={styles.menuBtn} hitSlop={{ top: 6, bottom: 6, left: 12, right: 10 }} accessibilityLabel="Open community menu">
          <Ionicons name="menu" size={24} color={colors.text} />
          {unreadTotal > 0 ? <View style={styles.dot} /> : null}
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {where.kind === "channel" && channelInfo?.id === where.id && channelInfo.members ? (
            <Text style={styles.small}>
              {channelInfo.members} {channelInfo.members === 1 ? "member" : "members"}
            </Text>
          ) : null}
        </View>
        <HeaderActions />
      </View>

      {tabs.length ? <ChannelTabs tabs={tabs} current={tab} onPick={setTab} unread={menu.unread?.channels?.[where.id] ?? 0} /> : null}

      {where.kind === "feed" ? (
        <Posts load={feed} empty="Posts from your school will show up here." />
      ) : where.kind === "channel" ? (
        tab === "messages" && where.messagesOn ? (
          <ChatRoom key={where.id} scope="channel" id={where.id} header={false} bottomSpace={space} />
        ) : (
          <Channel id={where.id} onInfo={setChannelInfo} />
        )
      ) : (
        <Inbox />
      )}

      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} menus={menu.menus} unread={menu.unread} current={where} onPick={pick} />
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card },
  // The ☰ icon starts at the page edge, right beside the title (the tap area is widened with hitSlop).
  menuBtn: { width: 28, height: 42, alignItems: "flex-start", justifyContent: "center" },
  dot: { position: "absolute", top: 8, right: 0, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.brand600, borderWidth: 1.5, borderColor: colors.card },
  small: { fontSize: 12, color: colors.subtle },
  title: { fontSize: 18, fontWeight: "700", color: colors.text },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 6 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.text, marginTop: 6 },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: "center" },
  tabs: { flexDirection: "row", gap: TAB_GAP, paddingHorizontal: TAB_PAD, paddingVertical: 6, backgroundColor: colors.card },
  tabHighlight: { position: "absolute", left: 0, top: 6, bottom: 6, borderRadius: 999, backgroundColor: colors.brand50 },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 999 },
  tabText: { fontSize: 15, fontWeight: "600", color: colors.subtle },
  tabTextOn: { color: colors.brand700 },
  inboxHead: { gap: 10, paddingTop: 12, paddingBottom: 10 },
  search: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 12, height: 42, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.card },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, paddingVertical: 0 },
  chip: { paddingHorizontal: 14, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.brand50, borderColor: colors.brand100 },
  chipText: { fontSize: 14, fontWeight: "500", color: colors.textMuted },
  chipTextOn: { fontWeight: "600", color: colors.brand700 },
  inboxRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.fill },
  inboxTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  inboxName: { flex: 1, fontSize: 15.5, fontWeight: "600", color: colors.text },
  inboxTime: { fontSize: 12, color: colors.subtle },
  inboxLast: { flex: 1, fontSize: 14, color: colors.subtle, marginTop: 2 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.brand600, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 11.5, fontWeight: "700", color: colors.onBrand },
  emojiIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
}));
