import { useEffect, useRef, useState } from "react";
import { Animated, Dimensions, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

const WIDTH = Math.min(320, Dimensions.get("window").width * 0.84);

function Badge({ n }) {
  const styles = useStyles();
  if (!n) return null;
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{n > 99 ? "99+" : n}</Text>
    </View>
  );
}

function Row({ icon, label, active, unread, onPress }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, active && styles.rowOn, pressed && !active && styles.rowPressed]} accessibilityRole="button" accessibilityState={{ selected: active }}>
      <View style={styles.rowIcon}>{icon}</View>
      <Text style={[styles.rowText, active && styles.rowTextOn]} numberOfLines={1}>
        {label}
      </Text>
      <Badge n={unread} />
    </Pressable>
  );
}

function ChannelIcon({ channel }) {
  const styles = useStyles();
  if (channel.imageUrl) return <Image source={{ uri: channel.imageUrl }} style={styles.channelImg} contentFit="cover" />;
  return <Text style={styles.emoji}>{channel.emoji || "💬"}</Text>;
}

// A channel group: a heading that opens and closes, and its channels.
function Group({ name, channels, current, unread, onPick }) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(true);
  return (
    <View style={styles.group}>
      <Pressable onPress={() => setOpen((v) => !v)} style={styles.groupHead} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Ionicons name="chevron-down" size={16} color={colors.brand600} style={{ transform: [{ rotate: open ? "0deg" : "-90deg" }] }} />
        <Text style={styles.groupName} numberOfLines={1}>
          {name}
        </Text>
      </Pressable>
      {open
        ? channels.map((c) => (
            <Row key={c.id} icon={<ChannelIcon channel={c} />} label={c.name} active={current.kind === "channel" && current.id === c.id} unread={unread.channels?.[c.id] ?? 0} onPress={() => onPick({ kind: "channel", id: c.id, name: c.name, feedOn: c.feedOn, messagesOn: c.messagesOn })} />
          ))
        : null}
    </View>
  );
}

// The community menu, like the website's sidebar: the Feed, Messages, then each school's channels under their group
// headings, and the school's links. It slides in from the left.
export function Sidebar({ open, onClose, menus, unread, current, onPick }) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(open);

  useEffect(() => {
    if (open) setShown(true);
    Animated.timing(slide, { toValue: open ? 1 : 0, duration: 230, useNativeDriver: true }).start(({ finished }) => {
      if (finished && !open) setShown(false);
    });
  }, [open, slide]);

  const pick = (where) => {
    onPick(where);
    onClose();
  };
  const blocks = menus ?? [];
  const empty = blocks.every((m) => m.groups.length === 0 && m.ungrouped.length === 0);

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: slide }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View style={[styles.panel, { paddingTop: insets.top + 8, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-WIDTH, 0] }) }] }]}>
        <View style={styles.head}>
          <Text style={styles.title}>Community</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close menu" style={styles.close}>
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: insets.bottom + 24 }}>
          <Row icon={<Text style={styles.emoji}>🧭</Text>} label="Feed" active={current.kind === "feed"} onPress={() => pick({ kind: "feed" })} />
          <Row icon={<Ionicons name="chatbubble-ellipses-outline" size={21} color={current.kind === "messages" ? colors.text : colors.textMuted} />} label="Messages" active={current.kind === "messages"} unread={unread?.dm ?? 0} onPress={() => pick({ kind: "messages" })} />

          <View style={styles.divider} />
          {menus === null ? null : empty ? (
            <Text style={styles.none}>No channels yet.</Text>
          ) : (
            blocks.map((m) => (
              <View key={m.creator?.id ?? "school"}>
                {blocks.length > 1 ? <Text style={styles.school}>{m.creator?.name}</Text> : null}
                {m.ungrouped.length ? <Group name="Channels" channels={m.ungrouped} current={current} unread={unread ?? {}} onPick={pick} /> : null}
                {m.groups.map((g) => (
                  <Group key={g.id} name={g.name} channels={g.channels} current={current} unread={unread ?? {}} onPick={pick} />
                ))}
              </View>
            ))
          )}

          {blocks.some((m) => m.links?.length) ? (
            <>
              <View style={styles.divider} />
              {blocks.flatMap((m) => m.links ?? []).map((l) => (
                <Row key={l.id} icon={<Ionicons name="link-outline" size={20} color={colors.textMuted} />} label={l.title} onPress={() => WebBrowser.openBrowserAsync(l.url)} />
              ))}
            </>
          ) : null}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: { backgroundColor: colors.backdrop },
  panel: { position: "absolute", left: 0, top: 0, bottom: 0, width: WIDTH, backgroundColor: colors.card, borderTopRightRadius: 20, borderBottomRightRadius: 20 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingBottom: 10 },
  title: { fontSize: 20, fontWeight: "700", color: colors.text },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 10, paddingVertical: 11, borderRadius: 8 },
  rowOn: { backgroundColor: colors.brand50 },
  rowPressed: { backgroundColor: colors.surface },
  rowIcon: { width: 26, alignItems: "center" },
  rowText: { flex: 1, fontSize: 15.5, fontWeight: "500", color: colors.textMuted },
  rowTextOn: { fontWeight: "600", color: colors.text },
  emoji: { fontSize: 19 },
  channelImg: { width: 24, height: 24, borderRadius: 12 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.brand600, alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 11.5, fontWeight: "700", color: colors.onBrand },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 8, marginHorizontal: 6 },
  group: { marginBottom: 4 },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingVertical: 10 },
  groupName: { flex: 1, fontSize: 13.5, fontWeight: "700", letterSpacing: 0.6, textTransform: "uppercase", color: colors.muted },
  school: { paddingHorizontal: 10, paddingTop: 10, paddingBottom: 2, fontSize: 12, fontWeight: "600", letterSpacing: 0.5, textTransform: "uppercase", color: colors.subtle },
  none: { paddingHorizontal: 10, paddingVertical: 14, fontSize: 14, color: colors.subtle },
}));
