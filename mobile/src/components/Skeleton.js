import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createStyles, useColors, useTheme } from "@/theme";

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
  const { dark } = useTheme();
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  useEffect(() => {
    acquire();
    return release;
  }, []);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={[styles.block, style]}>
      {width > 0 ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-width, width] }) }] }]}>
          <LinearGradient colors={["rgba(255,255,255,0)", dark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.6)", "rgba(255,255,255,0)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      ) : null}
    </View>
  );
}

// A line of text: slightly rounded ends, like the text it stands for.
const line = (width, height = 14) => ({ width, height, borderRadius: 4 });

// ---- the screens

// The list inside My courses: the search box, then course cards.
export function CoursesListSkeleton() {
  const styles = useStyles();
  return (
    <View style={{ padding: 12, gap: 12 }}>
      <View style={styles.courseSearch}>
        <Skeleton style={{ width: 19, height: 19, borderRadius: 10 }} />
        <Skeleton style={line(150, 14)} />
      </View>
      {[0, 1].map((i) => (
        <View key={i} style={styles.card}>
          {/* The picture sits inside the card with its own rounded corners, like the course card. */}
          <View style={{ paddingHorizontal: 14, paddingTop: 14 }}>
            <Skeleton style={{ aspectRatio: 16 / 9, borderRadius: 8 }} />
          </View>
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

// The first screen while the app checks the saved sign-in. The app opens on Community, so this is the Community
// screen: its top bar (menu, title, the three round buttons), the post cards and the tab bar. When the real screen
// takes over, its own feed placeholder sits in the same place, so the change can't be seen.
export function AppStartSkeleton() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <View style={[styles.bar, { paddingTop: insets.top + 8, paddingBottom: 8, paddingHorizontal: 12, gap: 8 }]}>
        <View style={{ width: 28, height: 42, alignItems: "flex-start", justifyContent: "center" }}>
          <Skeleton style={{ width: 24, height: 18, borderRadius: 4 }} />
        </View>
        <View style={{ flex: 1 }}>
          <Skeleton style={line(120, 18)} />
        </View>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} style={{ width: 38, height: 38, borderRadius: 19 }} />
        ))}
      </View>
      <View style={{ flex: 1, overflow: "hidden" }}>
        <FeedSkeleton />
      </View>
      <View style={{ paddingHorizontal: 10, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 12) }}>
        <View style={styles.tabBar}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={{ flex: 1, height: 62, alignItems: "center", justifyContent: "center", gap: 6 }}>
              <Skeleton style={{ width: 22, height: 22, borderRadius: 6 }} />
              <Skeleton style={line(48, 9)} />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

// A course page, like the real one: the cover, the coach name, title, progress and button, then the "Course
// content" card (the first section open with its lessons) and the About card.
export function CourseSkeleton() {
  const colors = useColors();
  const styles = useStyles();
  const section = (i) => (
    <View key={i} style={[styles.courseSection, i > 0 && { borderTopWidth: 1, borderTopColor: colors.fill }]}>
      <Skeleton style={{ width: 34, height: 34, borderRadius: 17 }} />
      <View style={{ flex: 1, gap: 7 }}>
        <Skeleton style={line(i % 2 ? "55%" : "70%", 15)} />
        <Skeleton style={line(110, 11)} />
      </View>
      <Skeleton style={{ width: 16, height: 16, borderRadius: 4 }} />
    </View>
  );
  return (
    <View>
      <Skeleton style={{ aspectRatio: 16 / 9, borderRadius: 0 }} />
      <View style={styles.head}>
        <Skeleton style={line(110, 11)} />
        <Skeleton style={line("85%", 22)} />
        <Skeleton style={line("55%", 22)} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
          <Skeleton style={line(130, 12)} />
          <Skeleton style={line(34, 12)} />
        </View>
        <Skeleton style={{ height: 8, borderRadius: 4 }} />
        <Skeleton style={{ height: 52, borderRadius: 8, marginTop: 8 }} />
      </View>
      <View style={{ paddingHorizontal: 12, paddingTop: 24, paddingBottom: 10, gap: 8 }}>
        <Skeleton style={line(150, 18)} />
        <Skeleton style={line(170, 12)} />
      </View>
      <View style={[styles.soft, { marginHorizontal: 12, overflow: "hidden" }]}>
        {section(0)}
        <View style={{ backgroundColor: colors.fillSoft, borderTopWidth: 1, borderTopColor: colors.fill }}>
          {[0, 1].map((l) => (
            <View key={l} style={[styles.courseLesson, l === 0 && { borderBottomWidth: 1, borderBottomColor: colors.fill }]}>
              <Skeleton style={{ width: 32, height: 32, borderRadius: 16 }} />
              <View style={{ flex: 1, gap: 7 }}>
                <Skeleton style={line(l ? "60%" : "75%", 14)} />
                <Skeleton style={line(70, 11)} />
              </View>
              <Skeleton style={{ width: 22, height: 22, borderRadius: 11 }} />
            </View>
          ))}
        </View>
        {[1, 2, 3].map(section)}
      </View>
      <View style={[styles.soft, { marginTop: 24, marginHorizontal: 12, padding: 16, gap: 10 }]}>
        <Skeleton style={line(150, 18)} />
        <Skeleton style={line("100%")} />
        <Skeleton style={line("90%")} />
      </View>
    </View>
  );
}

// A lesson, like the page: the player, the title, the three tabs, the description card, and the Prev / Mark as
// complete / Next bar at the bottom.
export function LessonSkeleton() {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={{ flex: 1, backgroundColor: colors.card }}>
      <Skeleton style={{ aspectRatio: 16 / 9, borderRadius: 0 }} />
      <View style={{ paddingHorizontal: 12, paddingTop: 14, paddingBottom: 4, gap: 10 }}>
        <Skeleton style={line("75%", 22)} />
        <Skeleton style={line("45%", 22)} />
      </View>
      <View style={styles.tabs}>
        <Skeleton style={{ width: 120, height: 38, borderRadius: 19 }} />
        <Skeleton style={line(96, 16)} />
        <Skeleton style={line(44, 16)} />
      </View>
      <View style={{ flex: 1, backgroundColor: colors.surface, padding: 12 }}>
        <View style={[styles.soft, { padding: 20, gap: 12 }]}>
          <Skeleton style={line("100%")} />
          <Skeleton style={line("94%")} />
          <Skeleton style={line("88%")} />
          <Skeleton style={line("60%")} />
        </View>
      </View>
      <View style={styles.footer}>
        <Skeleton style={line(56, 16)} />
        <Skeleton style={{ width: 170, height: 34, borderRadius: 17 }} />
        <Skeleton style={line(56, 16)} />
      </View>
    </View>
  );
}

// One comment or question in a white card: picture, name and time, then a few lines.
function TalkCard({ title = false, lines = 2 }) {
  const styles = useStyles();
  return (
    <View style={[styles.soft, { padding: 14, gap: 10 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Skeleton style={{ width: 36, height: 36, borderRadius: 18 }} />
        <View style={{ gap: 6 }}>
          <Skeleton style={line(120, 13)} />
          <Skeleton style={line(60, 11)} />
        </View>
      </View>
      {title ? <Skeleton style={line("80%", 17)} /> : null}
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} style={line(i === lines - 1 ? "55%" : "92%")} />
      ))}
    </View>
  );
}

// The comments under a lesson: the comment box, then a couple of comments.
export function CommentsSkeleton() {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Skeleton style={{ width: 36, height: 36, borderRadius: 18 }} />
        <Skeleton style={{ flex: 1, height: 42, borderRadius: 21 }} />
      </View>
      <TalkCard />
      <TalkCard lines={1} />
    </View>
  );
}

// The questions in a lesson's Q&A tab.
export function QuestionsSkeleton() {
  return (
    <View style={{ gap: 12 }}>
      {[0, 1, 2].map((i) => (
        <TalkCard key={i} title lines={1} />
      ))}
    </View>
  );
}

// One question with its replies.
export function QuestionSkeleton() {
  return (
    <View style={{ padding: 12, gap: 12 }}>
      <TalkCard title lines={3} />
      <Skeleton style={{ ...line(70, 13), marginTop: 4 }} />
      <TalkCard lines={2} />
      <TalkCard lines={1} />
    </View>
  );
}

// The Messages list: the search box, the filter chips, then rows of a picture, a name with the time, and the last
// message.
export function InboxSkeleton() {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View>
      <View style={{ gap: 10, paddingTop: 12, paddingBottom: 10 }}>
        <View style={styles.searchBox}>
          <Skeleton style={{ width: 18, height: 18, borderRadius: 9 }} />
          <Skeleton style={line(70, 13)} />
        </View>
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 12 }}>
          {[44, 72, 84, 64].map((w, i) => (
            <Skeleton key={i} style={{ width: w, height: 34, borderRadius: 17 }} />
          ))}
        </View>
      </View>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={styles.inboxRow}>
          <Skeleton style={{ width: 46, height: 46, borderRadius: 23 }} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
              <Skeleton style={line(i % 2 ? "45%" : "60%", 14)} />
              <Skeleton style={line(34, 11)} />
            </View>
            <Skeleton style={line(i % 3 === 1 ? "55%" : "80%", 12)} />
          </View>
        </View>
      ))}
      <View style={{ height: 1, backgroundColor: colors.fill }} />
    </View>
  );
}

// A chat: message bubbles, others' on the left with their picture, mine on the right, newest at the bottom.
const BUBBLES = [
  { mine: false, w: 210, h: 54 },
  { mine: false, w: 150, h: 38 },
  { mine: true, w: 190, h: 38 },
  { mine: false, w: 240, h: 70 },
  { mine: true, w: 130, h: 38 },
  { mine: true, w: 220, h: 54 },
  { mine: false, w: 170, h: 38 },
];
export function ChatSkeleton() {
  return (
    <View style={{ flex: 1, justifyContent: "flex-end", padding: 12, gap: 10 }}>
      {BUBBLES.map((b, i) => (
        <View key={i} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, justifyContent: b.mine ? "flex-end" : "flex-start" }}>
          {b.mine ? null : <Skeleton style={{ width: 28, height: 28, borderRadius: 14 }} />}
          {/* Rounded like the chat bubbles, with the small corner on the speaker's side. */}
          <Skeleton style={{ width: b.w, height: b.h, borderRadius: 16, ...(b.mine ? { borderBottomRightRadius: 4 } : { borderBottomLeftRadius: 4 }) }} />
        </View>
      ))}
    </View>
  );
}

// A quiz: the intro card and a couple of questions.
export function QuizSkeleton() {
  const styles = useStyles();
  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.quizCard, { margin: 12, marginBottom: 0, padding: 16, gap: 12 }]}>
        <Skeleton style={line("90%", 16)} />
        <Skeleton style={line("55%")} />
        <Skeleton style={line("65%")} />
      </View>
      {[0, 1].map((i) => (
        <View key={i} style={styles.question}>
          <Skeleton style={line(110, 12)} />
          <Skeleton style={line("90%", 18)} />
          {[0, 1, 2].map((o) => (
            <Skeleton key={o} style={{ height: 48, borderRadius: 8 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  block: { backgroundColor: colors.border, borderRadius: 8, overflow: "hidden" },
  // Cards like the real ones: radius 8, no border, a soft shadow.
  card: { backgroundColor: colors.card, borderRadius: 8, overflow: "hidden", boxShadow: colors.cardShadow },
  quizCard: { backgroundColor: colors.card, borderRadius: 8, boxShadow: colors.cardShadow },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, backgroundColor: colors.card },
  head: { backgroundColor: colors.card, padding: 16, paddingHorizontal: 12, gap: 10 },
  courseSection: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  courseLesson: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  tabBar: { flexDirection: "row", backgroundColor: colors.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: 38, padding: 7 },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 12, height: 42, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.card },
  inboxRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.fill },
  courseSearch: { flexDirection: "row", alignItems: "center", gap: 10, height: 50, paddingHorizontal: 16, borderRadius: 8, backgroundColor: colors.card, boxShadow: colors.cardShadow },
  commentBar: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card },
  soft: { backgroundColor: colors.card, borderRadius: 8, boxShadow: colors.cardShadow },
  tabs: { flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingHorizontal: 8, paddingVertical: 10 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 12, backgroundColor: colors.card },
  question: { backgroundColor: colors.card, padding: 16, paddingHorizontal: 12, gap: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
}));

// One post with its comments, and the comment box at the bottom.
export function PostSkeleton() {
  const styles = useStyles();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, padding: 12, overflow: "hidden" }}>
        <View style={[styles.card, { padding: 14, gap: 12 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Skeleton style={{ width: 40, height: 40, borderRadius: 20 }} />
            <View style={{ gap: 6 }}>
              <Skeleton style={line(120, 13)} />
              <Skeleton style={line(60, 11)} />
            </View>
          </View>
          <Skeleton style={line("95%")} />
          <Skeleton style={line("85%")} />
          <Skeleton style={line("50%")} />
          <Skeleton style={{ aspectRatio: 4 / 3, borderRadius: 8 }} />
          <Skeleton style={line(140, 12)} />
        </View>
        <Skeleton style={{ ...line(110, 16), marginTop: 16, marginBottom: 12 }} />
        <View style={{ gap: 16 }}>
          {[230, 170].map((w, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 12 }}>
              <Skeleton style={{ width: 36, height: 36, borderRadius: 18 }} />
              <Skeleton style={{ width: w, height: i ? 56 : 72, borderRadius: 16 }} />
            </View>
          ))}
        </View>
      </View>
      <View style={styles.commentBar}>
        <Skeleton style={{ width: 36, height: 36, borderRadius: 18 }} />
        <Skeleton style={{ flex: 1, height: 44, borderRadius: 22 }} />
        <Skeleton style={{ width: 24, height: 24, borderRadius: 6 }} />
      </View>
    </View>
  );
}

// The community feed: a few post cards.
export function FeedSkeleton() {
  const styles = useStyles();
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
          {i === 0 ? <Skeleton style={{ aspectRatio: 4 / 3, borderRadius: 8 }} /> : null}
          <Skeleton style={line(140, 12)} />
        </View>
      ))}
    </View>
  );
}
