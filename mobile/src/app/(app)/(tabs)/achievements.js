import { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Refresh } from "@/components/Refresh";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTabBarSpace } from "@/components/TabBar";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { AppHeader } from "@/components/AppHeader";
import { Medal } from "@/components/gamification/Medal";
import { PointCoin } from "@/components/gamification/PointCoin";
import { api } from "@/lib/api";
import { createStyles, useColors } from "@/theme";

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
  const colors = useColors();
  const styles = useStyles();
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
                <Text style={[styles.badgeSub, badge.earned && { color: colors.successText, fontWeight: "600" }]}>{badge.earned ? "Earned" : `At ${number(badge.threshold)} ${b.pointName}`}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {b.leaderboard ? (
        <View style={styles.section}>
          <View style={styles.boardHead}>
            <Text style={styles.sectionTitle}>Leaderboard</Text>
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
            <View style={[styles.board, switching && { opacity: 0.5 }]}>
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
  const styles = useStyles();
  return (
    // Like a coach's block: name, points with the rank, three badges, then the leaderboard with its period tabs.
    <View style={{ padding: 12 }}>
      <View style={styles.block}>
        <View style={styles.head}>
          <Skeleton style={{ height: 18, width: 170, borderRadius: 4 }} />
          <View style={styles.totalRow}>
            <Skeleton style={{ width: 32, height: 32, borderRadius: 16 }} />
            <Skeleton style={{ height: 24, width: 70, borderRadius: 4 }} />
            <Skeleton style={{ height: 13, width: 50, borderRadius: 4 }} />
            <Skeleton style={{ height: 28, width: 84, borderRadius: 999, marginLeft: "auto" }} />
          </View>
        </View>
        <View style={styles.section}>
          <Skeleton style={{ height: 15, width: 70, borderRadius: 4 }} />
          <View style={styles.badges}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.badge, { gap: 8 }]}>
                <Skeleton style={{ width: 64, height: 64, borderRadius: 32 }} />
                <Skeleton style={{ height: 12, width: 70, borderRadius: 4 }} />
                <Skeleton style={{ height: 10, width: 50, borderRadius: 4 }} />
              </View>
            ))}
          </View>
        </View>
        <View style={styles.section}>
          <Skeleton style={{ height: 15, width: 100, borderRadius: 4 }} />
          <Skeleton style={{ height: 40, borderRadius: 8, marginTop: 10 }} />
          <View style={styles.board}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.row, i < 3 && styles.line]}>
                <Skeleton style={{ height: 13, width: 24, borderRadius: 4 }} />
                <View style={styles.who}>
                  <Skeleton style={{ height: 14, width: i % 2 ? 110 : 140, borderRadius: 4 }} />
                </View>
                <Skeleton style={{ height: 14, width: 60, borderRadius: 4 }} />
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

// Achievements: the student's points, badges, rank and leaderboard for each coach who switched points on.
export default function Achievements() {
  const space = useTabBarSpace(); // room for the floating tab bar under the last item
  const colors = useColors();
  const styles = useStyles();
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={[]}>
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
        <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: space + 12, gap: 12, flexGrow: 1 }} refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}>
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

const useStyles = createStyles((colors) => ({
  block: { backgroundColor: colors.card, borderRadius: 8, padding: 16, boxShadow: colors.cardShadow },
  head: { gap: 10 },
  coach: { fontSize: 18, fontWeight: "700", color: colors.text },
  totalRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  total: { fontSize: 26, fontWeight: "700", color: colors.text },
  pointName: { fontSize: 14, color: colors.subtle },
  rank: { marginLeft: "auto", backgroundColor: colors.brand50, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  rankText: { fontSize: 13.5, fontWeight: "700", color: colors.brand700 },
  section: { marginTop: 20 },
  sectionTitle: { fontSize: 15.5, fontWeight: "700", color: colors.text },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 12 },
  badge: { width: "30%", flexGrow: 0, alignItems: "center", gap: 4 },
  badgeName: { fontSize: 13.5, fontWeight: "600", color: colors.text, textAlign: "center", marginTop: 4 },
  badgeSub: { fontSize: 11.5, color: colors.subtle, textAlign: "center" },
  boardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tabs: { flexDirection: "row", backgroundColor: colors.fill, borderRadius: 8, padding: 3, marginTop: 10 },
  tab: { flex: 1, height: 34, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: colors.card, boxShadow: `0px 1px 2px ${colors.shadow}` },
  tabText: { fontSize: 13, fontWeight: "600", color: colors.subtle },
  tabTextOn: { color: colors.text },
  empty: { fontSize: 14, color: colors.subtle, textAlign: "center", paddingVertical: 24 },
  board: { marginTop: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 8, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 11 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.fill },
  place: { width: 36, fontSize: 13.5, fontWeight: "700", color: colors.subtle },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontSize: 14.5, fontWeight: "500", color: colors.text },
  points: { fontSize: 14, fontWeight: "700", color: colors.text },
  pointsUnit: { fontSize: 12, fontWeight: "500", color: colors.subtle },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.text, textAlign: "center" },
  emptyText: { fontSize: 14.5, color: colors.subtle, textAlign: "center", marginTop: 6 },
}));
