import { useCallback, useState } from "react";
import { Pressable, ScrollView, Share, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/Button";
import { Refresh } from "@/components/Refresh";
import { Skeleton } from "@/components/Skeleton";
import { useTabBarSpace } from "@/components/TabBar";
import { Text } from "@/components/Text";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { SITE_URL } from "@/lib/config";
import { rupees } from "@/lib/money";
import { createStyles, useColors } from "@/theme";

// The school's storefront, laid out like the website's /c/<slug>: banner, photo, name, links, then the rows of offers the
// school arranged (a row of cards that scrolls sideways, or a list). Buying happens on the website, so an offer opens
// its page there.

// The networks' own logos in their own colours, drawn the same as the website's (a plain website gets a blue globe).
function SocialIcon({ name, size = 22 }) {
  const colors = useColors();
  if (name === "instagram")
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Defs>
          <RadialGradient id="ig-fill" cx="0.3" cy="1.05" r="1.25">
            <Stop offset="0" stopColor="#ffdd55" />
            <Stop offset="0.1" stopColor="#ffdd55" />
            <Stop offset="0.5" stopColor="#ff543e" />
            <Stop offset="1" stopColor="#c837ab" />
          </RadialGradient>
        </Defs>
        <Rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="url(#ig-fill)" />
        <Rect x="5.4" y="5.4" width="13.2" height="13.2" rx="4" fill="none" stroke="#fff" strokeWidth="1.8" />
        <Circle cx="12" cy="12" r="3.1" fill="none" stroke="#fff" strokeWidth="1.8" />
        <Circle cx="16.1" cy="7.9" r="1.05" fill="#fff" />
      </Svg>
    );
  if (name === "youtube")
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Rect x="1" y="4.5" width="22" height="15" rx="4.2" fill="#ff0000" />
        <Path d="M9.8 8.9v6.2l5.4-3.1z" fill="#fff" />
      </Svg>
    );
  if (name === "x")
    return (
      <Svg width={size - 2} height={size - 2} viewBox="0 0 24 24">
        <Path fill={colors.text} d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </Svg>
    );
  if (name === "website")
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.9" strokeLinecap="round">
        <Circle cx="12" cy="12" r="9.5" />
        <Ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
        <Path d="M2.8 9h18.4M2.8 15h18.4" />
      </Svg>
    );
  return <Ionicons name="link-outline" size={size} color={colors.text} />;
}

const initials = (name) =>
  String(name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

function Cover({ offer, style, icon = 40 }) {
  const colors = useColors();
  const styles = useStyles();
  if (offer.coverUrl) return <Image source={{ uri: offer.coverUrl }} style={style} contentFit="cover" transition={150} />;
  return (
    <View style={[style, styles.coverEmpty]}>
      <Ionicons name="book-outline" size={icon} color={colors.brand600} style={{ opacity: 0.6 }} />
    </View>
  );
}

function Price({ offer, size = 24 }) {
  const styles = useStyles();
  const free = offer.type === "FREE";
  const compare = !free && offer.compareAtPriceInr != null && offer.compareAtPriceInr > offer.priceInr;
  return (
    <View style={styles.priceRow}>
      <Text style={[styles.price, { fontSize: size }]}>{free ? "Free" : rupees(offer.priceInr)}</Text>
      {compare ? <Text style={styles.compare}>{rupees(offer.compareAtPriceInr)}</Text> : null}
    </View>
  );
}

function OfferCard({ offer, width, onOpen }) {
  const styles = useStyles();
  const free = offer.type === "FREE";
  return (
    <Pressable onPress={onOpen} style={[styles.card, { width }]} accessibilityRole="button" accessibilityLabel={offer.title}>
      <Cover offer={offer} style={styles.cardCover} />
      <Text style={styles.cardTitle} numberOfLines={2}>
        {offer.title}
      </Text>
      <View style={{ marginTop: "auto", paddingTop: 16, gap: 10 }}>
        <Price offer={offer} />
        <View style={styles.buy}>
          <Text style={styles.buyText}>{free ? "Get access" : "Buy now"}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function OfferRow({ offer, onOpen }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable onPress={onOpen} style={styles.row} accessibilityRole="button" accessibilityLabel={offer.title}>
      <Cover offer={offer} style={styles.rowCover} icon={26} />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {offer.title}
        </Text>
        <Price offer={offer} size={17} />
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.faint} />
    </Pressable>
  );
}

function StorefrontSkeleton() {
  return (
    <View style={{ padding: 12, gap: 12 }}>
      <Skeleton style={{ height: 140, borderRadius: 12 }} />
      <Skeleton style={{ width: 88, height: 88, borderRadius: 44, marginTop: -44, marginLeft: 8 }} />
      <Skeleton style={{ height: 28, width: 220, borderRadius: 4 }} />
      <Skeleton style={{ height: 16, width: 280, borderRadius: 4 }} />
      <Skeleton style={{ height: 22, width: 120, borderRadius: 4, marginTop: 16 }} />
      <Skeleton style={{ height: 300, borderRadius: 16 }} />
    </View>
  );
}

export default function Storefront() {
  const space = useTabBarSpace(); // room for the floating tab bar under the last item
  const colors = useColors();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { user, features } = useAuth();
  const slug = features?.storefrontSlug;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!slug) return;
    const res = await api.storefront(slug);
    if (res.ok) {
      setData(res.data);
      setError("");
    } else setError(res.data?.error ?? "Could not load the storefront.");
  }, [slug]);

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

  const pageUrl = slug ? `${SITE_URL}/c/${encodeURIComponent(slug)}` : "";
  const open = (url) => WebBrowser.openBrowserAsync(url);
  // The browser does not share the app's sign-in, so the student's details go along for the website's checkout to fill in
  // (they can still change them there; the website then takes them out of the address).
  const filled = Object.entries({ name: user?.name?.trim(), email: user?.email, phone: user?.phone }).filter(([, v]) => v);
  const buyer = filled.length ? `?${new URLSearchParams(Object.fromEntries(filled))}` : "";
  const cardWidth = Math.min(width * 0.84, 384);
  const creator = data?.creator;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={[]}>
      <AppHeader title="Storefront" />
      {!data && !error ? (
        <StorefrontSkeleton />
      ) : !data ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: space + 12 }} refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />}>
          <View style={{ paddingHorizontal: 12, paddingTop: 12 }}>
            <View style={styles.banner}>
              {creator.coverUrl ? (
                <Image source={{ uri: creator.coverUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={150} />
              ) : (
                <LinearGradient colors={[colors.brand600, colors.brand500, "#fbbf24"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} />
              )}
            </View>
          </View>

          <View style={styles.who}>
            <View style={styles.whoTop}>
              <View style={styles.avatar}>
                {creator.avatarUrl ? (
                  <Image source={{ uri: creator.avatarUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
                ) : (
                  <Text style={styles.avatarText}>{initials(creator.displayName)}</Text>
                )}
              </View>
              <View style={styles.icons}>
                {creator.links.map((link) => (
                  <Pressable key={link.key} onPress={() => open(link.url)} style={styles.iconBtn} accessibilityRole="link" accessibilityLabel={link.label}>
                    <SocialIcon name={link.key} />
                  </Pressable>
                ))}
                <Pressable onPress={() => Share.share({ message: `${creator.displayName}\n${pageUrl}`, url: pageUrl })} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="Share">
                  <Ionicons name="share-outline" size={19} color={colors.text} />
                </Pressable>
              </View>
            </View>
            <Text style={styles.name}>{creator.displayName}</Text>
            {creator.tagline ? <Text style={styles.tagline}>{creator.tagline}</Text> : null}
            {creator.bio ? <Text style={styles.bio}>{creator.bio}</Text> : null}
          </View>

          {data.sections.length === 0 ? (
            <View style={[styles.section, styles.sectionFirst]}>
              <Text style={styles.sectionTitle}>Offers</Text>
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="book-outline" size={22} color={colors.brand600} />
                </View>
                <Text style={styles.emptyTitle}>Nothing on sale yet</Text>
                <Text style={styles.emptyText}>{creator.displayName} has not published anything yet. Check back soon.</Text>
              </View>
            </View>
          ) : (
            data.sections.map((section, index) => {
              const openOffer = (offer) => open(`${pageUrl}/${encodeURIComponent(offer.slug)}${buyer}`);
              return (
                <View key={section.id} style={[styles.section, index === 0 && styles.sectionFirst]}>
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  {section.layout === "LIST" ? (
                    <View style={{ gap: 12, marginTop: 16 }}>
                      {section.offers.map((offer) => (
                        <OfferRow key={offer.id} offer={offer} onOpen={() => openOffer(offer)} />
                      ))}
                    </View>
                  ) : (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth + 12} decelerationRate="fast" contentContainerStyle={{ gap: 12, paddingTop: 16, paddingHorizontal: 12 }} style={{ marginHorizontal: -12 }}>
                      {section.offers.map((offer) => (
                        <OfferCard key={offer.id} offer={offer} width={cardWidth} onOpen={() => openOffer(offer)} />
                      ))}
                    </ScrollView>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  banner: { height: 140, borderRadius: 12, overflow: "hidden", backgroundColor: colors.brand50 },
  who: { paddingHorizontal: 12 },
  whoTop: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: -44 },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 4, borderColor: colors.surface, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarText: { fontSize: 28, fontWeight: "600", color: colors.brand700 },
  icons: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 56 },
  iconBtn: { width: 40, height: 40, borderRadius: 8, backgroundColor: colors.card, boxShadow: colors.cardShadow, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 28, fontWeight: "700", color: colors.text, marginTop: 16 },
  tagline: { fontSize: 17, color: colors.muted, marginTop: 8, lineHeight: 24 },
  bio: { fontSize: 15, color: colors.subtle, marginTop: 16, lineHeight: 23 },
  section: { marginTop: 32, paddingHorizontal: 12 },
  sectionFirst: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 28 },
  sectionTitle: { fontSize: 22, fontWeight: "600", color: colors.text },
  card: { borderRadius: 8, padding: 16, backgroundColor: colors.card, boxShadow: colors.cardShadow },
  cardCover: { width: "100%", aspectRatio: 16 / 9, borderRadius: 8, overflow: "hidden" },
  coverEmpty: { backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 16, fontWeight: "600", color: colors.text, marginTop: 14, lineHeight: 22 },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  price: { fontWeight: "700", color: colors.text },
  compare: { fontSize: 14, color: colors.subtle, textDecorationLine: "line-through" },
  buy: { height: 44, borderRadius: 8, backgroundColor: colors.brand500, alignItems: "center", justifyContent: "center" },
  buyText: { fontSize: 15, fontWeight: "600", color: "#ffffff" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 8, padding: 10, backgroundColor: colors.card, boxShadow: colors.cardShadow },
  rowCover: { width: 120, aspectRatio: 16 / 9, borderRadius: 8, overflow: "hidden" },
  rowBody: { flex: 1, minWidth: 0, gap: 6 },
  rowTitle: { fontSize: 15.5, fontWeight: "600", color: colors.text, lineHeight: 21 },
  empty: { alignItems: "center", borderWidth: 1, borderStyle: "dashed", borderColor: colors.border, borderRadius: 12, paddingVertical: 48, paddingHorizontal: 24, marginTop: 24 },
  emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: colors.text, marginTop: 12 },
  emptyText: { fontSize: 14.5, color: colors.subtle, textAlign: "center", marginTop: 6 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
}));
