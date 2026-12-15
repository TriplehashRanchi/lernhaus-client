import { useCallback, useState } from "react";
import { FlatList, Image, Linking, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/Button";
import { PillTabs } from "@/components/PillTabs";
import { Refresh } from "@/components/Refresh";
import { Skeleton } from "@/components/Skeleton";
import { useTabBarSpace } from "@/components/TabBar";
import { Text } from "@/components/Text";
import { api } from "@/lib/api";
import { createStyles, useColors } from "@/theme";

function SessionCard({ s, completed }) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      {s.thumbnailUrl ? <Image source={{ uri: s.thumbnailUrl }} style={styles.thumb} /> : null}
      <View style={{ padding: 14 }}>
        <Text style={styles.title}>{s.title}</Text>
        <Text style={styles.meta}>{s.coach}</Text>
        <Text style={styles.when}>
          {s.day} · {s.time}
        </Text>
        {s.description ? (
          <Text style={styles.meta} numberOfLines={3}>
            {s.description}
          </Text>
        ) : null}
        <View style={{ marginTop: 14 }}>
          {completed ? (
            <View style={styles.done}>
              <Ionicons name="checkmark-circle" size={16} color="#047857" />
              <Text style={styles.doneText}>Completed</Text>
            </View>
          ) : s.joinUrl ? (
            <Button title="Join workshop" onPress={() => Linking.openURL(s.joinUrl).catch(() => {})} />
          ) : (
            <Text style={styles.soon}>The join button appears 15 minutes before the start. Pull down to refresh.</Text>
          )}
        </View>
      </View>
    </View>
  );
}

// The Workshops tab: the live sessions of what the student bought. Upcoming (soonest first) or Completed (latest first).
export default function Workshops() {
  const colors = useColors();
  const styles = useStyles();
  const space = useTabBarSpace(); // room for the floating tab bar under the last item
  const [tab, setTab] = useState("upcoming");
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await api.workshops(tab);
    if (res.ok) {
      setItems(res.data.sessions ?? []);
      setError("");
    } else setError(res.data?.error ?? "Could not load your workshops.");
  }, [tab]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  function pick(next) {
    if (next === tab) return;
    setItems(null);
    setError("");
    setTab(next);
  }

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={[]}>
      <AppHeader title="Workshops" />
      <PillTabs
        tabs={[
          { id: "upcoming", label: "Upcoming" },
          { id: "completed", label: "Completed" },
        ]}
        current={tab}
        onPick={pick}
      />
      {items === null && !error ? (
        <View style={{ padding: 12, gap: 12 }}>
          <Skeleton style={{ height: 180, borderRadius: 8 }} />
          <Skeleton style={{ height: 180, borderRadius: 8 }} />
        </View>
      ) : items === null ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <SessionCard s={item} completed={tab === "completed"} />}
          contentContainerStyle={{ padding: 12, paddingBottom: space + 12, gap: 12, flexGrow: 1 }}
          refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}
          ListEmptyComponent={
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Ionicons name="videocam-outline" size={30} color={colors.brand600} />
              </View>
              <Text style={styles.emptyTitle}>{tab === "completed" ? "No completed workshops" : "No upcoming workshops"}</Text>
              <Text style={styles.emptyText}>
                {tab === "completed" ? "Sessions you could have joined show up here once they are over." : "When a live session is scheduled for something you bought, it shows up here."}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  card: { backgroundColor: colors.card, borderRadius: 8, overflow: "hidden", boxShadow: colors.cardShadow },
  thumb: { width: "100%", aspectRatio: 16 / 9 },
  title: { fontSize: 16.5, fontWeight: "700", color: colors.text },
  meta: { fontSize: 13.5, color: colors.subtle, marginTop: 2 },
  when: { fontSize: 14.5, fontWeight: "600", color: colors.text, marginTop: 8 },
  soon: { fontSize: 13.5, color: colors.subtle },
  done: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: "#ecfdf5", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  doneText: { fontSize: 13.5, fontWeight: "600", color: "#047857" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.text },
  emptyText: { fontSize: 14.5, color: colors.subtle, textAlign: "center", marginTop: 6 },
}));
