import { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Refresh } from "@/components/Refresh";
import { Image } from "expo-image";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTabBarSpace } from "@/components/TabBar";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { AppHeader } from "@/components/AppHeader";
import { Avatar } from "@/components/community/Avatar";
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

// A badge in a ring: full and glowing once earned, a growing arc and a lock before.
function BadgeRing({ badge, total }) {
  const colors = useColors();
  const size = 64;
  const box = 80;
  const r = 37;
  const c = 2 * Math.PI * r;
  const frac = badge.earned ? 1 : Math.min(1, Math.max(0, total / Math.max(1, badge.threshold)));
  return (
    <View style={{ width: box, height: box, alignItems: "center", justifyContent: "center" }}>
      <Svg width={box} height={box} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={box / 2} cy={box / 2} r={r} stroke={colors.fill} strokeWidth={4} fill="none" />
        <Circle cx={box / 2} cy={box / 2} r={r} stroke={badge.earned ? "#eab530" : colors.brand500} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} />
      </Svg>
      <View style={badge.earned ? { borderRadius: 999, boxShadow: "0px 0px 14px #eab53099" } : null}>
        <BadgeIcon icon={badge.icon} size={size - 8} earned={badge.earned} />
      </View>
      {badge.earned ? null : (
        <View style={[styles0.lock, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="lock-closed" size={11} color={colors.subtle} />
        </View>
      )}
    </View>
  );
}
const styles0 = { lock: { position: "absolute", right: 4, bottom: 4, width: 22, height: 22, borderRadius: 11, borderWidth: 1, alignItems: "center", justifyContent: "center" } };

// Gold, silver and bronze: solid steps in the metal's colour, with a darker edge.
const PODIUM = {
  1: { height: 132, ring: "#eab530", fill: "#eab530", edge: "#b27a0b", medal: "gold" },
  2: { height: 100, ring: "#9aa6b6", fill: "#a7b2c1", edge: "#7f8b9c", medal: "silver" },
  3: { height: 76, ring: "#c9824f", fill: "#c9824f", edge: "#8f4f2a", medal: "bronze" },
};

// The top three on a podium: tinted, outlined steps with the medal drawn on each, first in the middle and tallest.
function Podium({ rows, pointName }) {
  const colors = useColors();
  const styles = useStyles();
  const byRank = (r) => rows.find((x) => x.rank === r);
  return (
    <View style={styles.podium}>
      {[2, 1, 3].map((place) => {
        const row = byRank(place);
        if (!row) return <View key={place} style={{ flex: 1 }} />;
        const look = PODIUM[place];
        const first = place === 1;
        const initial = (row.name || "S").trim().charAt(0).toUpperCase();
        const size = first ? 72 : 54;
        return (
          <View key={place} style={styles.podiumCol}>
            {row.badge ? (
              <View style={{ marginBottom: 6 }}>
                <BadgeIcon icon={row.badge.icon} size={first ? 34 : 28} />
              </View>
            ) : null}
            <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, borderColor: look.ring, borderWidth: first ? 4 : 3, backgroundColor: colors.card, boxShadow: `0px 3px 10px ${look.ring}66` }]}>
              {row.avatarUrl ? (
                <Image source={{ uri: row.avatarUrl }} style={{ width: size, height: size }} contentFit="cover" />
              ) : (
                <Text style={[styles.avatarText, { fontSize: first ? 28 : 21, color: colors.text }]}>{initial}</Text>
              )}
            </View>
            <Text style={[styles.podiumName, row.me && { fontWeight: "700", color: colors.brand600 }]} numberOfLines={1}>
              {row.me ? "You" : row.name || "Student"}
            </Text>
            <Text style={styles.podiumPoints} numberOfLines={1}>
              {number(row.points)} {pointName}
            </Text>
            <View style={[styles.step, { height: look.height }]}>
              <Svg width="100%" height="100%" style={{ position: "absolute" }}>
                <Defs>
                  <LinearGradient id={`fade${place}`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={look.fill} stopOpacity={0.95} />
                    <Stop offset="1" stopColor={look.fill} stopOpacity={0.12} />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill={`url(#fade${place})`} />
              </Svg>
              <Text style={[styles.stepNum, { fontSize: first ? 38 : 30 }]}>{place}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Block({ b, period, onPeriod, switching }) {
  const space = useTabBarSpace(); // the orange panel runs under the floating tab bar
  const colors = useColors();
  const styles = useStyles();
  const top = b.leaderboard ? b.leaderboard.filter((r) => r.rank <= 3) : [];
  const rest = b.leaderboard ? b.leaderboard.filter((r) => r.rank > 3) : [];
  return (
    <View style={[styles.block, !(b.leaderboard && rest.length) && { paddingBottom: space + 12 }]}>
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
                <BadgeRing badge={badge} total={b.total} />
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
            <View style={switching && { opacity: 0.5 }}>
              {top.length ? <Podium rows={top} pointName={b.pointName} /> : null}
              {rest.length ? (
            <View style={[styles.board, { paddingBottom: space + 12 }]}>
              {rest.map((row, i) => (
                <View key={i} style={[styles.row, row.me && { borderWidth: 2, borderColor: colors.brand500 }]}>
                  <Text style={[styles.place, row.me && { color: colors.brand600 }]}>#{row.rank}</Text>
                  <Avatar name={row.name} url={row.avatarUrl} size={32} />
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
              ) : null}
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}

function AchievementsSkeleton() {
  const styles = useStyles();
  const space = useTabBarSpace();
  return (
    // Like a coach's block: name, points with the rank, three badge rings, the period tabs, the podium, then the tinted list.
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
              <Skeleton style={{ width: 80, height: 80, borderRadius: 40 }} />
              <Skeleton style={{ height: 12, width: 70, borderRadius: 4 }} />
              <Skeleton style={{ height: 10, width: 50, borderRadius: 4 }} />
            </View>
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <Skeleton style={{ height: 15, width: 100, borderRadius: 4 }} />
        <Skeleton style={{ height: 40, borderRadius: 8, marginTop: 10 }} />
        <View style={styles.podium}>
          {[
            { size: 54, step: 100 },
            { size: 72, step: 132 },
            { size: 54, step: 76 },
          ].map((p, i) => (
            <View key={i} style={styles.podiumCol}>
              <Skeleton style={{ width: 28, height: 28, borderRadius: 14, marginBottom: 6 }} />
              <Skeleton style={{ width: p.size, height: p.size, borderRadius: p.size / 2 }} />
              <Skeleton style={{ height: 13, width: 70, borderRadius: 4, marginTop: 8 }} />
              <Skeleton style={{ height: 12, width: 56, borderRadius: 4, marginTop: 6, marginBottom: 8 }} />
              <Skeleton style={{ width: "100%", height: p.step, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderRadius: 0 }} />
            </View>
          ))}
        </View>
        <View style={[styles.board, { paddingBottom: space + 12 }]}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.row}>
              <Skeleton style={{ height: 13, width: 24, borderRadius: 4 }} />
              <Skeleton style={{ width: 32, height: 32, borderRadius: 16 }} />
              <View style={styles.who}>
                <Skeleton style={{ height: 14, width: i % 2 ? 110 : 140, borderRadius: 4 }} />
              </View>
              <Skeleton style={{ height: 14, width: 60, borderRadius: 4 }} />
            </View>
          ))}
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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }} edges={[]}>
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
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}>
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
  block: { backgroundColor: colors.card, padding: 16, paddingBottom: 0 },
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
  board: { marginTop: 12, marginHorizontal: -16, backgroundColor: colors.panel, borderTopLeftRadius: 36, borderTopRightRadius: 36, paddingTop: 18, paddingHorizontal: 12, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.card, borderRadius: 8 },
  place: { width: 36, fontSize: 13.5, fontWeight: "700", color: colors.subtle },
  podium: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 16 },
  podiumCol: { flex: 1, alignItems: "center" },
  avatar: { alignItems: "center", justifyContent: "center", borderWidth: 2.5, overflow: "hidden" },
  avatarText: { fontWeight: "700" },
  podiumName: { fontSize: 13, fontWeight: "600", color: colors.text, marginTop: 6, maxWidth: "100%" },
  podiumPoints: { fontSize: 12, color: colors.subtle, marginBottom: 8, maxWidth: "100%" },
  stepNum: { fontWeight: "800", color: "#ffffff", textShadowColor: "#00000055", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2, },
  step: { width: "100%", borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: "hidden", alignItems: "center", paddingTop: 14 },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontSize: 14.5, fontWeight: "500", color: colors.text },
  points: { fontSize: 14, fontWeight: "700", color: colors.text },
  pointsUnit: { fontSize: 12, fontWeight: "500", color: colors.subtle },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.text, textAlign: "center" },
  emptyText: { fontSize: 14.5, color: colors.subtle, textAlign: "center", marginTop: 6 },
}));
