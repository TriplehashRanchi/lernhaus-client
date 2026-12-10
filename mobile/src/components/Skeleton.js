import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/theme";

// Placeholders shown while a screen loads: grey blocks in the shape of the real screen, with a soft light sweeping
// across them. One animation drives every block on screen, and it only runs while at least one block is showing.
const sweep = new Animated.Value(0);
let users = 0;
let loop = null;

function acquire() {
  users += 1;
  if (!loop) {
    loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
  }
}
function release() {
  users -= 1;
  if (users <= 0 && loop) {
    loop.stop();
    loop = null;
    sweep.setValue(0);
    users = 0;
  }
}

export function Skeleton({ style }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    acquire();
    return release;
  }, []);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[styles.block, style]}>
      {width > 0 ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-width, width] }) }] }]}>
          <LinearGradient colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.6)", "rgba(255,255,255,0)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      ) : null}
    </View>
  );
}

const line = (width, height = 14) => ({ width, height, borderRadius: 6 });

// ---- the screens

// The list inside My courses.
export function CoursesListSkeleton() {
  return (
    <View style={{ padding: 16, gap: 16 }}>
      <Skeleton style={line(130, 22)} />
      {[0, 1].map((i) => (
        <View key={i} style={styles.card}>
          <Skeleton style={{ aspectRatio: 16 / 9, borderRadius: 0 }} />
          <View style={{ padding: 14, gap: 10 }}>
            <Skeleton style={line(90, 12)} />
            <Skeleton style={line("85%", 18)} />
            <Skeleton style={line(150, 12)} />
            <Skeleton style={{ height: 6, borderRadius: 3, marginTop: 4 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

// The whole of My courses (top bar and list), for the moment the app checks the saved sign-in.
export function AppStartSkeleton() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={[styles.bar, { paddingTop: insets.top + 12 }]}>
        <Skeleton style={line(140, 24)} />
        <Skeleton style={{ width: 36, height: 36, borderRadius: 18 }} />
      </View>
      <CoursesListSkeleton />
    </View>
  );
}

// A course page.
export function CourseSkeleton() {
  return (
    <View>
      <Skeleton style={{ aspectRatio: 16 / 9, borderRadius: 0 }} />
      <View style={styles.head}>
        <Skeleton style={line(100, 12)} />
        <Skeleton style={line("80%", 24)} />
        <Skeleton style={line("60%", 14)} />
        <Skeleton style={{ height: 6, borderRadius: 3, marginTop: 4 }} />
        <Skeleton style={{ height: 52, borderRadius: 12, marginTop: 8 }} />
      </View>
      <Skeleton style={{ ...line(160, 20), margin: 16, marginTop: 24 }} />
      {[0, 1, 2].map((s) => (
        <View key={s} style={styles.section}>
          <View style={styles.sectionHead}>
            <Skeleton style={line("55%", 16)} />
          </View>
          {[0, 1].map((l) => (
            <View key={l} style={styles.lesson}>
              <Skeleton style={{ width: 22, height: 22, borderRadius: 11 }} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton style={line("75%", 14)} />
                <Skeleton style={line(90, 11)} />
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

// A lesson: the player, the title and some lines of text.
export function LessonSkeleton() {
  return (
    <View>
      <Skeleton style={{ aspectRatio: 16 / 9, borderRadius: 0 }} />
      <View style={{ padding: 16, gap: 12 }}>
        <Skeleton style={line("70%", 22)} />
        <Skeleton style={line("100%")} />
        <Skeleton style={line("95%")} />
        <Skeleton style={line("88%")} />
        <Skeleton style={line("60%")} />
      </View>
    </View>
  );
}

// A quiz: the intro card and a couple of questions.
export function QuizSkeleton() {
  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.card, { margin: 16, marginBottom: 0, padding: 16, gap: 12 }]}>
        <Skeleton style={line("90%", 16)} />
        <Skeleton style={line("55%")} />
        <Skeleton style={line("65%")} />
      </View>
      {[0, 1].map((i) => (
        <View key={i} style={styles.question}>
          <Skeleton style={line(110, 12)} />
          <Skeleton style={line("90%", 18)} />
          {[0, 1, 2].map((o) => (
            <Skeleton key={o} style={{ height: 50, borderRadius: 12 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: "#e2e8f0", borderRadius: 8, overflow: "hidden" },
  card: { backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: colors.border },
  head: { backgroundColor: "#fff", padding: 16, gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  section: { backgroundColor: "#fff", borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, marginBottom: -1 },
  sectionHead: { paddingHorizontal: 16, paddingVertical: 16, backgroundColor: colors.surface },
  lesson: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border },
  question: { backgroundColor: "#fff", padding: 16, gap: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
});

// The community feed: a few post cards.
export function FeedSkeleton() {
  return (
    <View style={{ padding: 12, gap: 12 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.card, { padding: 14, gap: 12 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Skeleton style={{ width: 40, height: 40, borderRadius: 20 }} />
            <View style={{ gap: 6 }}>
              <Skeleton style={line(120, 13)} />
              <Skeleton style={line(60, 11)} />
            </View>
          </View>
          <Skeleton style={line("95%")} />
          <Skeleton style={line("80%")} />
          {i === 0 ? <Skeleton style={{ aspectRatio: 4 / 3, borderRadius: 12 }} /> : null}
          <Skeleton style={line(140, 12)} />
        </View>
      ))}
    </View>
  );
}
