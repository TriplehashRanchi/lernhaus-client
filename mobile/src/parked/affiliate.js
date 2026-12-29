// AFFILIATE OFF: parked here, outside src/app, so it is not a page and is not in the Android or iOS build.
// To bring it back: see mobile/PARKED-FEATURES.md.

import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Share, View } from "react-native";
import { Refresh } from "@/components/Refresh";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { SITE_URL } from "@/lib/config";
import { rupees } from "@/lib/money";
import { createStyles, useColors } from "@/theme";

const day = (d) => new Date(d).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });

// The same six figures as the website, each with its colour (names of theme colours).
const FIGURES = [
  { key: "clicks", name: "Clicks", icon: "finger-print-outline", bg: "fill", fg: "textSoft", count: true },
  { key: "saleCount", name: "Sales", icon: "bag-handle-outline", bg: "fill", fg: "purple", count: true },
  { key: "earned", name: "Earned", icon: "cash-outline", bg: "brand100", fg: "brand700" },
  { key: "onHold", name: "On hold", icon: "time-outline", bg: "warningSoft", fg: "warningText" },
  { key: "ready", name: "Ready", icon: "wallet-outline", bg: "infoBg", fg: "info" },
  { key: "paid", name: "Paid", icon: "checkmark-circle-outline", bg: "successSoft", fg: "successText" },
];

const STATUS = {
  "On hold": { bg: "border", fg: "textSoft" },
  Ready: { bg: "infoBg", fg: "info" },
  Paid: { bg: "success", fg: "onBrand" },
  Cancelled: { bg: "dangerSoft", fg: "danger" },
};

function Section({ title, hint, children }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <View style={{ marginTop: 10, gap: 10 }}>{children}</View>
    </View>
  );
}

// One link to share: what the affiliate earns from it, Copy and Share.
function LinkCard({ link }) {
  const colors = useColors();
  const styles = useStyles();
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const url = `${SITE_URL}${link.path}`;

  async function copy() {
    await Clipboard.setStringAsync(url);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <View style={styles.linkCard}>
      <Text style={styles.linkTitle}>{link.title}</Text>
      <Text style={styles.linkEarn}>
        You earn {link.percent}%, about {rupees(Math.floor((link.priceInr * link.percent) / 100))} on a {rupees(link.priceInr)} sale
      </Text>
      <Text style={styles.url} numberOfLines={2} selectable>
        {url}
      </Text>
      <View style={styles.linkActions}>
        <Pressable onPress={copy} style={({ pressed }) => [styles.linkBtn, copied && styles.linkBtnDone, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel="Copy link">
          <Ionicons name={copied ? "checkmark" : "copy-outline"} size={17} color={copied ? colors.successText : colors.text} />
          <Text style={[styles.linkBtnText, copied && { color: colors.successText }]}>{copied ? "Copied" : "Copy link"}</Text>
        </Pressable>
        <Pressable
          onPress={() => Share.share({ message: `${link.title}: ${url}` }).catch(() => {})}
          style={({ pressed }) => [styles.linkBtn, styles.linkBtnBrand, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel="Share link"
        >
          <Ionicons name="share-social-outline" size={17} color={colors.onBrand} />
          <Text style={[styles.linkBtnText, { color: colors.onBrand }]}>Share</Text>
        </Pressable>
      </View>
    </View>
  );
}

function SaleRow({ sale, last }) {
  const colors = useColors();
  const styles = useStyles();
  const tone = STATUS[sale.status] ?? STATUS["On hold"];
  return (
    <View style={[styles.saleRow, !last && styles.line]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.saleBuyer}>{sale.buyer}</Text>
        <Text style={styles.saleSub} numberOfLines={1}>
          {sale.offer} · {day(sale.createdAt)}
        </Text>
        <Text style={styles.saleSub}>Sale {rupees(sale.amountInr)}</Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 6 }}>
        <Text style={styles.saleEarn}>{rupees(sale.commissionInr)}</Text>
        <View style={[styles.pill, { backgroundColor: colors[tone.bg] }]}>
          <Text style={[styles.pillText, { color: colors[tone.fg] }]}>{sale.status.toUpperCase()}</Text>
        </View>
      </View>
    </View>
  );
}

// Where this coach pays the affiliate: the saved details with Edit, or a tile to add them.
function PaymentDetails({ block }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const open = () => router.push({ pathname: "/affiliate-payment", params: { id: block.id } });
  if (!block.bank && !block.upiId) {
    return (
      <Pressable onPress={open} style={({ pressed }) => [styles.addTile, pressed && { backgroundColor: colors.fill }]} accessibilityRole="button">
        <View style={styles.addIcon}>
          <Ionicons name="add" size={22} color={colors.textSoft} />
        </View>
        <Text style={styles.addText}>Add bank account or UPI</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.payCard}>
      <View style={styles.payIcon}>
        <Ionicons name="business-outline" size={20} color={colors.textSoft} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.payName}>{block.bank ? block.bank.name : "UPI"}</Text>
        {block.bank ? <Text style={styles.paySub}>Bank account XXXX XXXX {block.bank.last4}</Text> : null}
        {block.bank ? <Text style={styles.paySub}>IFSC {block.bank.ifsc}</Text> : null}
        {block.upiId ? <Text style={styles.paySub}>UPI {block.upiId}</Text> : null}
      </View>
      <Pressable onPress={open} style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel="Edit payment details">
        <Ionicons name="pencil" size={14} color={colors.text} />
        <Text style={styles.editText}>Edit</Text>
      </Pressable>
    </View>
  );
}

// One coach's block: figures, links, sales, payments and payment details.
function Block({ block }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.block}>
      <Text style={styles.coach}>{block.creatorName}</Text>
      {block.paused ? <Text style={styles.paused}>Your links are paused, so new sales do not earn. What you already earned stays.</Text> : null}

      <View style={styles.figures}>
        {FIGURES.map((f) => (
          <View key={f.key} style={styles.figure}>
            <View style={styles.figureHead}>
              <View style={[styles.figureIcon, { backgroundColor: colors[f.bg] }]}>
                <Ionicons name={f.icon} size={16} color={colors[f.fg]} />
              </View>
              <Text style={styles.figureName}>{f.name}</Text>
            </View>
            <Text style={styles.figureValue} numberOfLines={1} adjustsFontSizeToFit>
              {f.count ? Number(block[f.key] ?? 0).toLocaleString("en-IN") : rupees(block[f.key])}
            </Text>
          </View>
        ))}
      </View>

      {!block.paused ? (
        <Section title="Your links">
          {block.links.length ? block.links.map((l) => <LinkCard key={l.id} link={l} />) : <Text style={styles.empty}>No offer is open to affiliates right now.</Text>}
        </Section>
      ) : null}

      <Section title="Your sales">
        {block.sales.length ? (
          <View style={styles.listCard}>
            {block.sales.map((s, i) => (
              <SaleRow key={s.id} sale={s} last={i === block.sales.length - 1} />
            ))}
          </View>
        ) : (
          <Text style={styles.empty}>No sales yet. Share your link to get started.</Text>
        )}
      </Section>

      {block.payments.length ? (
        <Section title="Payments to you">
          <View style={styles.listCard}>
            {block.payments.map((p, i) => (
              <View key={p.id} style={[styles.payRow, i < block.payments.length - 1 && styles.line]}>
                <Text style={styles.saleSub} numberOfLines={2}>
                  {day(p.createdAt)}
                  {p.note ? ` · ${p.note}` : ""}
                </Text>
                <Text style={styles.saleEarn}>{rupees(p.amountInr)}</Text>
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      <Section title="Payment details" hint={`Where ${block.creatorName} sends the commission you earn.`}>
        <PaymentDetails block={block} />
      </Section>
    </View>
  );
}

function AffiliateSkeleton() {
  const styles = useStyles();
  return (
    <View style={{ padding: 12 }}>
      <View style={styles.block}>
        {/* Like a coach's block: the name, the four figures (icon, name, amount), then "Your links" with a link card. */}
        <Skeleton style={{ height: 18, width: 160, borderRadius: 4 }} />
        <View style={styles.figures}>
          {FIGURES.map((f) => (
            <View key={f.key} style={styles.figure}>
              <View style={styles.figureHead}>
                <Skeleton style={{ width: 28, height: 28, borderRadius: 7 }} />
                <Skeleton style={{ height: 12, width: 60, borderRadius: 4 }} />
              </View>
              <Skeleton style={{ height: 21, width: 80, borderRadius: 4, marginTop: 10 }} />
            </View>
          ))}
        </View>
        <Skeleton style={{ height: 15, width: 90, borderRadius: 4, marginTop: 20 }} />
        <View style={[styles.linkCard, { marginTop: 12, gap: 8 }]}>
          <Skeleton style={{ height: 15, width: "70%", borderRadius: 4 }} />
          <Skeleton style={{ height: 12, width: "45%", borderRadius: 4 }} />
          <Skeleton style={{ height: 40, borderRadius: 8, marginTop: 4 }} />
        </View>
      </View>
    </View>
  );
}

// Affiliate: the student's links, sales and earnings for each coach who invited them (the same as the website).
export default function Affiliate() {
  const colors = useColors();
  const styles = useStyles();
  const [blocks, setBlocks] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await api.affiliate();
    if (res.ok) {
      setBlocks(res.data.blocks ?? []);
      setError("");
    } else setError(res.data?.error ?? "Could not load your affiliate page.");
  }, []);

  // Reloads when coming back, e.g. after saving payment details.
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
      <TopBar title="Affiliate" />
      {blocks === null && !error ? (
        <AffiliateSkeleton />
      ) : blocks === null ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 12, gap: 12, flexGrow: 1 }} refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}>
          {blocks.length ? (
            blocks.map((b) => <Block key={b.id} block={b} />)
          ) : (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Ionicons name="people-circle-outline" size={30} color={colors.brand600} />
              </View>
              <Text style={styles.emptyTitle}>You are not an affiliate yet</Text>
              <Text style={styles.emptyText}>When a coach invites this email address, your links and earnings show here.</Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const card = (colors) => ({ backgroundColor: colors.card, borderRadius: 8, boxShadow: colors.cardShadow });

const useStyles = createStyles((colors) => ({
  block: { ...card(colors), padding: 16 },
  coach: { fontSize: 18, fontWeight: "700", color: colors.text },
  paused: { marginTop: 10, padding: 12, borderRadius: 8, backgroundColor: colors.warningBg, color: colors.warningText, fontSize: 13.5, lineHeight: 19 },
  figures: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  figure: { width: "48%", flexGrow: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12 },
  figureHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  figureIcon: { width: 28, height: 28, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  figureName: { fontSize: 13, fontWeight: "500", color: colors.subtle },
  figureValue: { fontSize: 21, fontWeight: "700", color: colors.text, marginTop: 10 },
  section: { marginTop: 20 },
  sectionTitle: { fontSize: 15.5, fontWeight: "700", color: colors.text },
  hint: { fontSize: 13, color: colors.subtle, marginTop: 2 },
  empty: { fontSize: 14, color: colors.subtle },
  linkCard: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, gap: 4 },
  linkTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
  linkEarn: { fontSize: 13, color: colors.subtle },
  url: { marginTop: 6, padding: 10, borderRadius: 8, backgroundColor: colors.surface, fontSize: 12.5, color: colors.textSoft },
  linkActions: { flexDirection: "row", gap: 8, marginTop: 8 },
  linkBtn: { flex: 1, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.card },
  linkBtnDone: { borderColor: colors.successLine, backgroundColor: colors.successBg },
  linkBtnBrand: { backgroundColor: colors.brand600, borderColor: colors.brand600 },
  linkBtnText: { fontSize: 14, fontWeight: "600", color: colors.text },
  listCard: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, overflow: "hidden" },
  line: { borderBottomWidth: 1, borderBottomColor: colors.fill },
  saleRow: { flexDirection: "row", gap: 12, padding: 12 },
  saleBuyer: { fontSize: 14.5, fontWeight: "600", color: colors.text },
  saleSub: { fontSize: 12.5, color: colors.subtle, flexShrink: 1 },
  saleEarn: { fontSize: 15, fontWeight: "700", color: colors.text },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillText: { fontSize: 10.5, fontWeight: "700", letterSpacing: 0.4 },
  payRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 12 },
  addTile: { height: 120, borderRadius: 8, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.line, backgroundColor: colors.fillSoft, alignItems: "center", justifyContent: "center", gap: 10 },
  addIcon: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: colors.textMuted, alignItems: "center", justifyContent: "center" },
  addText: { fontSize: 15, fontWeight: "600", color: colors.muted },
  payCard: { flexDirection: "row", alignItems: "flex-start", gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12 },
  payIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" },
  payName: { fontSize: 15, fontWeight: "600", color: colors.text },
  paySub: { fontSize: 13, color: colors.subtle },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 5, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: colors.border },
  editText: { fontSize: 13.5, fontWeight: "600", color: colors.text },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.text, textAlign: "center" },
  emptyText: { fontSize: 14.5, color: colors.subtle, textAlign: "center", marginTop: 6 },
}));
