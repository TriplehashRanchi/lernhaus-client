// PURCHASES OFF: parked here, outside src/app, so it is not a page and is not in the Android or iOS build.
// To bring it back: see mobile/PARKED-FEATURES.md.

import { useCallback, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { Refresh } from "@/components/Refresh";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { createStyles, useColors } from "@/theme";

// Paise to "₹1,499" (or "₹1,499.50" when there are paise).
const rupees = (paise) => {
  const r = (paise ?? 0) / 100;
  return `₹${r.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
const when = (d) => new Date(d).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });

// Colours are names of theme colours.
const STATUS = {
  PAID: { label: "Paid", color: "success", bg: "successBg" },
  FREE: { label: "Free", color: "info", bg: "infoBg" },
  REFUNDED: { label: "Refunded", color: "warningText", bg: "warningBg" },
};

function Row({ label, value, mono }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, mono && styles.mono]} selectable>
        {value}
      </Text>
    </View>
  );
}

function Purchase({ p }) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const status = p.status === "PAID" && p.amountInr === 0 ? STATUS.FREE : STATUS[p.status] ?? STATUS.PAID;
  return (
    <View style={styles.card}>
      <Pressable onPress={() => setOpen((o) => !o)} style={({ pressed }) => [styles.head, pressed && { backgroundColor: colors.fillSoft }]} accessibilityRole="button" accessibilityLabel={`${p.title}, ${status.label}`} accessibilityState={{ expanded: open }}>
        {p.coverUrl ? (
          <Image source={{ uri: p.coverUrl }} style={styles.cover} contentFit="cover" transition={150} />
        ) : (
          <View style={[styles.cover, styles.coverEmpty]}>
            <Ionicons name="book-outline" size={22} color={colors.brand600} />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title} numberOfLines={2}>
            {p.title}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {p.coach} · {when(p.date)}
          </Text>
          <View style={styles.priceLine}>
            <Text style={[styles.price, p.status === "REFUNDED" && styles.struck]}>{p.amountInr ? rupees(p.amountInr) : "Free"}</Text>
            <View style={[styles.pill, { backgroundColor: colors[status.bg] }]}>
              <Text style={[styles.pillText, { color: colors[status.color] }]}>{status.label}</Text>
            </View>
          </View>
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.faint} />
      </Pressable>

      {open ? (
        <View style={styles.details}>
          {p.courses.length ? (
            <View style={{ gap: 6, marginBottom: 6 }}>
              <Text style={styles.rowLabel}>{p.courses.length === 1 ? "Course" : `${p.courses.length} courses`}</Text>
              {p.courses.map((c) => (
                <View key={c.id} style={styles.courseLine}>
                  <Ionicons name="play-circle-outline" size={16} color={colors.brand600} />
                  <Text style={styles.courseText} numberOfLines={2}>
                    {c.title}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          {p.discountInr ? (
            <>
              <Row label="Price" value={rupees(p.amountInr + p.discountInr)} />
              <Row label={p.couponCode ? `Coupon ${p.couponCode}` : "Discount"} value={`− ${rupees(p.discountInr)}`} />
            </>
          ) : null}
          <Row label={p.status === "REFUNDED" ? "Paid, then refunded" : "Amount paid"} value={p.amountInr ? rupees(p.amountInr) : "Free"} />
          <Row label="Date" value={new Date(p.date).toLocaleString([], { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })} />
          {p.paymentId ? <Row label="Payment ID" value={p.paymentId} mono /> : null}
          <Row label="Order ID" value={p.id} mono />
        </View>
      ) : null}
    </View>
  );
}

function ListSkeleton() {
  const styles = useStyles();
  return (
    <View style={{ padding: 12, gap: 12 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.card, styles.head]}>
          <Skeleton style={[styles.cover, { borderRadius: 6 }]} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton style={{ height: 16, width: "80%", borderRadius: 4 }} />
            <Skeleton style={{ height: 12, width: "55%", borderRadius: 4 }} />
            <Skeleton style={{ height: 14, width: 90, borderRadius: 4 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

// Purchase history: everything the student bought (or got free), newest first. Tap one for its courses, coupon,
// payment and order IDs.
export default function Purchases() {
  const colors = useColors();
  const styles = useStyles();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await api.purchases();
    if (res.ok) {
      setItems(res.data.purchases ?? []);
      setError("");
    } else setError(res.data?.error ?? "Could not load your purchases.");
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={[]}>
      <TopBar title="Purchase history" />
      {items === null && !error ? (
        <ListSkeleton />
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
          keyExtractor={(p) => p.id}
          renderItem={({ item }) => <Purchase p={item} />}
          contentContainerStyle={{ padding: 12, gap: 12, flexGrow: 1 }}
          refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}
          ListEmptyComponent={
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Ionicons name="receipt-outline" size={28} color={colors.brand600} />
              </View>
              <Text style={styles.emptyTitle}>No purchases yet</Text>
              <Text style={styles.emptyText}>Courses you buy will show up here.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  card: { backgroundColor: colors.card, borderRadius: 8, overflow: "hidden", boxShadow: colors.cardShadow },
  head: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  cover: { width: 84, height: 56, borderRadius: 6, backgroundColor: colors.fill },
  coverEmpty: { backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15.5, fontWeight: "600", color: colors.text },
  sub: { fontSize: 13, color: colors.subtle },
  priceLine: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  price: { fontSize: 15, fontWeight: "700", color: colors.text },
  struck: { textDecorationLine: "line-through", color: colors.faint },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillText: { fontSize: 12, fontWeight: "600" },
  details: { borderTopWidth: 1, borderTopColor: colors.fill, paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  courseLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  courseText: { flex: 1, fontSize: 14.5, color: colors.text },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  rowLabel: { fontSize: 13.5, color: colors.subtle },
  rowValue: { flexShrink: 1, fontSize: 14, fontWeight: "500", color: colors.text, textAlign: "right" },
  mono: { fontSize: 12.5, color: colors.textMuted },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.text },
  emptyText: { fontSize: 14.5, color: colors.subtle, textAlign: "center", marginTop: 6 },
}));
