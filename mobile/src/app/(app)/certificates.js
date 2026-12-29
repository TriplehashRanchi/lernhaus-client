import { useCallback, useState } from "react";
import { FlatList, Pressable, Share, StyleSheet, View } from "react-native";
import { Refresh } from "@/components/Refresh";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { Text } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { SITE_URL } from "@/lib/config";
import { createStyles, useColors } from "@/theme";

// The main colours of each certificate design on the website (components/certificates/certificate-view.js).
const DESIGNS = {
  violet: { accent: "#5b21d6", bg: "#f5f3ff", soft: "#c4b5fd" },
  midnight: { accent: "#b38b2d", bg: "#f3f4f6", soft: "#e7cf86" },
  gold: { accent: "#8a6416", bg: "#fbf8ef", soft: "#e8cf8a" },
  modern: { accent: "#1d4ed8", bg: "#ffffff", soft: "#bfdbfe" },
  mint: { accent: "#0f8a6c", bg: "#ffffff", soft: "#8ddcc0" },
};

const day = (d) => new Date(d).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
const open = (url) => WebBrowser.openBrowserAsync(url).catch(() => {});

// The picture of the certificate: the website's own certificate, drawn by the website (its page with ?embed=1 is just
// the sheet), so every design looks here exactly as it does there. It is a picture only: touches go through it to the
// card, and it does not scroll. Until it has loaded, or if it cannot load (no internet), the simple picture below shows.
function Preview({ c }) {
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <View>
      <SimplePreview c={c} />
      {!failed && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: shown ? 1 : 0 }]}>
          <WebView
            source={{ uri: `${SITE_URL}${c.path}?embed=1` }}
            style={{ flex: 1, backgroundColor: "transparent" }}
            scrollEnabled={false}
            bounces={false}
            overScrollMode="never"
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            onLoadEnd={() => setShown(true)}
            onError={() => setFailed(true)}
            onHttpError={() => setFailed(true)}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </View>
      )}
    </View>
  );
}

// A small picture of the certificate in its design's colours: the title, the student's name and the course.
function SimplePreview({ c }) {
  const styles = useStyles();
  const d = DESIGNS[c.design] ?? DESIGNS.violet;
  return (
    <View style={[styles.sheet, { backgroundColor: d.bg }]}>
      <View style={[styles.frame, { borderColor: d.accent }]}>
        <View style={[styles.frameInner, { borderColor: d.soft }]}>
          <Ionicons name="ribbon" size={26} color={d.accent} />
          <Text style={[styles.sheetTitle, { color: d.accent }]} numberOfLines={1}>
            {(c.title || "Certificate").replace(/\s*<br\s*\/?>\s*/gi, " ").toUpperCase()}
          </Text>
          <Text style={styles.sheetSmall}>This is to certify that</Text>
          <Text style={styles.sheetName} numberOfLines={1}>
            {c.studentName}
          </Text>
          <View style={[styles.sheetRule, { backgroundColor: d.soft }]} />
          <Text style={styles.sheetSmall} numberOfLines={1}>
            has completed {c.courseTitle}
          </Text>
        </View>
      </View>
    </View>
  );
}

function CertificateCard({ c }) {
  const colors = useColors();
  const styles = useStyles();
  const url = `${SITE_URL}${c.path}`;
  return (
    <View style={styles.card}>
      <Pressable onPress={() => open(url)} accessibilityRole="button" accessibilityLabel={`Open the certificate for ${c.courseTitle}`}>
        <Preview c={c} />
      </Pressable>
      <View style={{ padding: 14, paddingTop: 12 }}>
        <Text style={styles.course} numberOfLines={2}>
          {c.courseTitle}
        </Text>
        <Text style={styles.meta}>{c.creatorName}</Text>
        <Text style={styles.meta}>Issued {day(c.issuedAt)}</Text>
        <View style={styles.actions}>
          <Pressable onPress={() => open(url)} style={({ pressed }) => [styles.btn, styles.btnBrand, pressed && { opacity: 0.85 }]} accessibilityRole="button">
            <Ionicons name="open-outline" size={17} color={colors.brand700} />
            <Text style={[styles.btnText, { color: colors.brand700 }]}>View</Text>
          </Pressable>
          <Pressable onPress={() => open(`${url}?download=1`)} style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel="Download certificate">
            <Ionicons name="download-outline" size={17} color={colors.text} />
            <Text style={styles.btnText}>Download</Text>
          </Pressable>
          <Pressable
            onPress={() => Share.share({ message: `My certificate for ${c.courseTitle}: ${url}` }).catch(() => {})}
            style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel="Share certificate"
          >
            <Ionicons name="share-social-outline" size={18} color={colors.text} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function ListSkeleton() {
  const styles = useStyles();
  return (
    <View style={{ padding: 12, gap: 12 }}>
      {[0, 1].map((i) => (
        <View key={i} style={styles.card}>
          <Skeleton style={{ aspectRatio: 297 / 210, borderRadius: 0 }} />
          <View style={{ padding: 14, gap: 8 }}>
            <Skeleton style={{ height: 17, width: "70%", borderRadius: 4 }} />
            <Skeleton style={{ height: 12, width: "40%", borderRadius: 4 }} />
            <Skeleton style={{ height: 12, width: "35%", borderRadius: 4 }} />
            {/* The View and Download buttons. */}
            <View style={styles.actions}>
              <Skeleton style={{ flex: 1, height: 42, borderRadius: 8 }} />
              <Skeleton style={{ flex: 1, height: 42, borderRadius: 8 }} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

// My certificates: every certificate the student earned. View opens it on the website, Download opens it there
// with the save-as-PDF dialog, and Share sends its link.
export default function Certificates() {
  const colors = useColors();
  const styles = useStyles();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await api.certificates();
    if (res.ok) {
      setItems(res.data.certificates ?? []);
      setError("");
    } else setError(res.data?.error ?? "Could not load your certificates.");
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
      <TopBar title="My certificates" />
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
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => <CertificateCard c={item} />}
          contentContainerStyle={{ padding: 12, gap: 12, flexGrow: 1 }}
          refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}
          ListEmptyComponent={
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Ionicons name="ribbon-outline" size={30} color={colors.brand600} />
              </View>
              <Text style={styles.emptyTitle}>No certificates yet</Text>
              <Text style={styles.emptyText}>Finish every lesson of a course that offers a certificate and it will show up here.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  card: { backgroundColor: colors.card, borderRadius: 8, overflow: "hidden", boxShadow: colors.cardShadow },
  sheet: { aspectRatio: 297 / 210, padding: 12 },
  frame: { flex: 1, borderWidth: 1.5, borderRadius: 4, padding: 4 },
  frameInner: { flex: 1, borderWidth: 1, borderRadius: 2, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, gap: 4 },
  sheetTitle: { fontSize: 15, fontWeight: "800", letterSpacing: 2, marginTop: 2 },
  sheetSmall: { fontSize: 11, color: "#64748b" },
  sheetName: { fontSize: 20, fontWeight: "700", color: "#0f172a", fontStyle: "italic", marginTop: 2 },
  sheetRule: { height: 1.5, width: "50%", marginVertical: 2 },
  course: { fontSize: 16.5, fontWeight: "700", color: colors.text },
  meta: { fontSize: 13.5, color: colors.subtle, marginTop: 2 },
  actions: { flexDirection: "row", gap: 8, marginTop: 14 },
  btn: { flex: 1, height: 42, borderRadius: 8, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.card },
  btnBrand: { backgroundColor: colors.brand50, borderColor: colors.brand50 },
  btnText: { fontSize: 14, fontWeight: "600", color: colors.text },
  iconBtn: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.text },
  emptyText: { fontSize: 14.5, color: colors.subtle, textAlign: "center", marginTop: 6 },
}));
