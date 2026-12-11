import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { AppHeader } from "@/components/AppHeader";
import { Medal } from "@/components/gamification/Medal";
import { PointCoin } from "@/components/gamification/PointCoin";
import { api } from "@/lib/api";
import { colors } from "@/theme";

const number = (n) => Number(n ?? 0).toLocaleString("en-IN");

const PERIODS = [
  { value: "all", label: "All time" },
  { value: "month", label: "This month" },
  { value: "week", label: "This week" },
];

const isUpload = (icon) => typeof icon === "string" && icon.startsWith("http");

// The coach's point icon: the website's coin drawing, or their own picture.
function PointIcon({ icon, size = 32 }) {
  if (isUpload(icon)) return <Image source={{ uri: icon }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />;
  return <PointCoin icon={icon} size={size} />;
}

// A badge: the website's medal drawing, or the coach's own picture. Not earned yet: grey and faded, like the website.
function BadgeIcon({ icon, size = 64, earned = true }) {
  const faded = earned ? null : { opacity: 0.3 };
  if (isUpload(icon)) return <Image source={{ uri: icon }} style={[{ width: size, height: size, borderRadius: size / 2 }, faded]} contentFit="cover" />;
  return (
    <View style={faded}>
      <Medal icon={icon} size={size} greyed={!earned} />
    </View>
  );
}

function Block({ b, period, onPeriod, switching }) {
  return (
    <View style={styles.block}>
      <View style={styles.head}>
        <Text style={styles.coach} numberOfLines={2}>
          {b.creator.name}
        </Text>
        <View style={styles.totalRow}>
          <PointIcon icon={b.pointIcon} />
          <Text style={styles.total}>{number(b.total)}</Text>
          <Text style={styles.pointName}>{b.pointName}</Text>
          {b.rank != null ? (
            <View style={styles.rank}>
              <Text style={styles.rankText}>Rank #{b.rank}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {b.badges.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Badges</Text>
          <View style={styles.badges}>
            {b.badges.map((badge) => (
              <View key={badge.id} style={styles.badge}>
                <BadgeIcon icon={badge.icon} earned={badge.earned} />
                <Text style={styles.badgeName} numberOfLines={2}>
                  {badge.name}
                </Text>
                <Text style={[styles.badgeSub, badge.earned && { color: "#15803d", fontWeight: "600" }]}>{badge.earned ? "Earned" : `At ${number(badge.threshold)} ${b.pointName}`}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {b.leaderboard ? (
        <View style={styles.section}>
          <View style={styles.boardHead}>
            <Text style={styles.sectionTitle}>Leaderboard</Text>
            {switching ? <ActivityIndicator size="small" color={colors.brand600} /> : null}
          </View>
          <View style={styles.tabs}>
            {PERIODS.map((p) => (
              <Pressable key={p.value} onPress={() => onPeriod(p.value)} style={[styles.tab, p.value === period && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: p.value === period }}>
                <Text style={[styles.tabText, p.value === period && styles.tabTextOn]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>
          {b.leaderboard.length === 0 ? (
            <Text style={styles.empty}>No one has points in this period yet.</Text>
          ) : (
            <View style={styles.board}>
              {b.leaderboard.map((row, i) => (
                <View key={i} style={[styles.row, i < b.leaderboard.length - 1 && styles.line, row.me && { backgroundColor: colors.brand50 }]}>
                  <Text style={[styles.place, row.rank <= 3 && { color: colors.brand600 }]}>#{row.rank}</Text>
                  <View style={styles.who}>
                    <Text style={[styles.name, row.me && { fontWeight: "700" }]} numberOfLines={1}>
                      {row.me ? `${row.name || "You"} (you)` : row.name || "Student"}
                    </Text>
                    {row.badge ? <BadgeIcon icon={row.badge.icon} size={24} /> : null}
                  </View>
                  <Text style={styles.points}>
                    {number(row.points)} <Text style={styles.pointsUnit}>{b.pointName}</Text>
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

function AchievementsSkeleton() {
  return (
    <View style={{ padding: 16 }}>
      <View style={[styles.block, { gap: 14 }]}>
        <Skeleton style={{ height: 20, width: 160, borderRadius: 4 }} />
        <Skeleton style={{ height: 30, width: 200, borderRadius: 6 }} />
        <View style={{ flexDirection: "row", gap: 14 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} style={{ width: 60, height: 60, borderRadius: 30 }} />
          ))}
        </View>
        <Skeleton style={{ height: 160, borderRadius: 10 }} />
      </View>
    </View>
  );
}

// Achievements: the student's points, badges, rank and leaderboard for each coach who switched points on.
export default function Achievements() {
  const [period, setPeriod] = useState("all");
  const [blocks, setBlocks] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [switching, setSwitching] = useState(false);

  const load = useCallback(async (p) => {
    const res = await api.achievements(p);
    if (res.ok) {
      setBlocks(res.data.blocks ?? []);
      setError("");
    } else setError(res.data?.error ?? "Could not load your achievements.");
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(period);
    }, [load, period])
  );

  async function choosePeriod(p) {
    if (p === period) return;
    setSwitching(true);
    setPeriod(p);
    await load(p);
    setSwitching(false);
  }

  async function refresh() {
    setRefreshing(true);
    await load(period);
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <AppHeader title="Achievements" />
      {blocks === null && !error ? (
        <AchievementsSkeleton />
      ) : blocks === null ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={() => load(period)} />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, flexGrow: 1 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand600} />}>
          {blocks.length ? (
            blocks.map((b) => <Block key={b.creator.id} b={b} period={period} onPeriod={choosePeriod} switching={switching} />)
          ) : (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Ionicons name="trophy-outline" size={30} color={colors.brand600} />
              </View>
              <Text style={styles.emptyTitle}>Nothing to show yet</Text>
              <Text style={styles.emptyText}>When one of your courses has points and badges switched on, you will see yours here.</Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: "#fff", borderRadius: 8, padding: 16, boxShadow: "0px 1px 3px rgba(15, 23, 42, 0.08)" },
  head: { gap: 10 },
  coach: { fontSize: 18, fontWeight: "700", color: colors.text },
  totalRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  total: { fontSize: 26, fontWeight: "700", color: colors.text },
  pointName: { fontSize: 14, color: "#64748b" },
  rank: { marginLeft: "auto", backgroundColor: colors.brand50, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14 },
  rankText: { fontSize: 13.5, fontWeight: "700", color: colors.brand700 },
  section: { marginTop: 20 },
  sectionTitle: { fontSize: 15.5, fontWeight: "700", color: colors.text },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 12 },
  badge: { width: "30%", flexGrow: 0, alignItems: "center", gap: 4 },
  badgeName: { fontSize: 13.5, fontWeight: "600", color: colors.text, textAlign: "center", marginTop: 4 },
  badgeSub: { fontSize: 11.5, color: "#64748b", textAlign: "center" },
  boardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tabs: { flexDirection: "row", backgroundColor: "#f1f5f9", borderRadius: 10, padding: 3, marginTop: 10 },
  tab: { flex: 1, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: "#fff", boxShadow: "0px 1px 2px rgba(15, 23, 42, 0.12)" },
  tabText: { fontSize: 13, fontWeight: "600", color: "#64748b" },
  tabTextOn: { color: colors.text },
  empty: { fontSize: 14, color: "#64748b", textAlign: "center", paddingVertical: 24 },
  board: { marginTop: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 11 },
  line: { borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  place: { width: 36, fontSize: 13.5, fontWeight: "700", color: "#64748b" },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontSize: 14.5, fontWeight: "500", color: colors.text },
  points: { fontSize: 14, fontWeight: "700", color: colors.text },
  pointsUnit: { fontSize: 12, fontWeight: "500", color: "#64748b" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.text, textAlign: "center" },
  emptyText: { fontSize: 14.5, color: "#64748b", textAlign: "center", marginTop: 6 },
});
