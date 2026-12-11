import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import { Button } from "@/components/Button";
import { Html } from "@/components/Html";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { SITE_URL } from "@/lib/config";
import { TYPE_LABEL, duration } from "@/lib/format";
import { CourseSkeleton } from "@/components/Skeleton";
import { createStyles, useColors } from "@/theme";

// The website's lesson type icons, as the nearest built-in ones.
const TYPE_ICON = { VIDEO: "play", TEXT: "document-text", LINK: "link", AUDIO: "headset", IMAGE: "image", PDF: "document-text", ASSIGNMENT: "clipboard", QUIZ: "clipboard" };

// The whole course's length, e.g. "2h 5m" or "45 min".
function totalTime(sec) {
  const m = Math.round((sec ?? 0) / 60);
  if (m < 1) return null;
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

// A small ring that fills as the section's lessons are done; a full green one with a tick when all are.
function Ring({ done, total, locked }) {
  const colors = useColors();
  const styles = useStyles();
  const size = 34;
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const all = total > 0 && done === total;
  if (locked) {
    return (
      <View style={[styles.ring, { backgroundColor: colors.fill }]}>
        <Ionicons name="lock-closed" size={14} color={colors.faint} />
      </View>
    );
  }
  if (all) {
    return (
      <View style={[styles.ring, { backgroundColor: colors.success }]}>
        <Ionicons name="checkmark" size={18} color={colors.onBrand} />
      </View>
    );
  }
  return (
    <View style={styles.ring}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
        {done > 0 ? (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.brand600} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${(c * done) / total} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        ) : null}
      </Svg>
      <Text style={styles.ringText}>{done}</Text>
    </View>
  );
}

function Lesson({ lesson, onOpen, last }) {
  const colors = useColors();
  const styles = useStyles();
  const meta = [TYPE_LABEL[lesson.type] ?? "Lesson", duration(lesson.durationSec), lesson.resources ? `${lesson.resources} resource${lesson.resources === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ");
  return (
    <Pressable disabled={lesson.locked} onPress={onOpen} style={({ pressed }) => [styles.lesson, !last && styles.lessonLine, pressed && { backgroundColor: colors.surface }]} accessibilityRole="button" accessibilityLabel={lesson.title}>
      <View style={[styles.typeIcon, lesson.locked && { backgroundColor: colors.fill }]}>
        <Ionicons name={TYPE_ICON[lesson.type] ?? "document-text"} size={15} color={lesson.locked ? colors.faint : colors.brand600} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.lessonTitle, lesson.locked && { color: colors.faint }]} numberOfLines={2}>
          {lesson.title}
        </Text>
        <Text style={styles.lessonMeta}>{meta}</Text>
      </View>
      {/* Done, still to do (an empty circle) or locked, at the end of the row. */}
      <View style={[styles.check, lesson.done && styles.checkDone, lesson.locked && styles.checkLocked]}>
        {lesson.done ? <Ionicons name="checkmark" size={14} color={colors.onBrand} /> : lesson.locked ? <Ionicons name="lock-closed" size={11} color={colors.faint} /> : null}
      </View>
    </Pressable>
  );
}

// "Your certificate is ready" (as on the website, once every lesson is done): open it, or copy its link.
function CertificateCard({ certificate }) {
  const colors = useColors();
  const styles = useStyles();
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const url = `${SITE_URL}${certificate.path}`;
  async function copy() {
    await Clipboard.setStringAsync(url);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }
  return (
    <View style={styles.cert}>
      <View style={styles.certHead}>
        <View style={styles.certIcon}>
          <Ionicons name="ribbon-outline" size={22} color={colors.onBrand} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.certTitle}>Your certificate is ready</Text>
          <Text style={styles.certText}>Download it, or share the link to show you finished this course.</Text>
        </View>
      </View>
      <View style={styles.certActions}>
        <Pressable onPress={() => WebBrowser.openBrowserAsync(url).catch(() => {})} style={({ pressed }) => [styles.certMain, pressed && { opacity: 0.85 }]} accessibilityRole="button">
          <Text style={styles.certMainText}>View and download</Text>
        </Pressable>
        <Pressable onPress={copy} style={({ pressed }) => [styles.certCopy, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel="Copy link">
          <Ionicons name={copied ? "checkmark" : "link"} size={16} color={copied ? colors.successText : colors.text} />
          <Text style={[styles.certCopyText, copied && { color: colors.successText }]}>{copied ? "Copied" : "Copy link"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const SHORT = 320; // shown before "Read more"
const SPARE = 64; // a text only a little longer than that is simply shown whole

// "About this course": a long text shows its beginning and "Read more", like the website.
function About({ html }) {
  const colors = useColors();
  const styles = useStyles();
  const [height, setHeight] = useState(0);
  const [open, setOpen] = useState(false);
  const long = height > SHORT + SPARE;
  const clipped = long && !open;
  return (
    <View style={styles.about}>
      <Text style={styles.heading}>About this course</Text>
      <View style={styles.divider} />
      <View style={clipped && { maxHeight: SHORT, overflow: "hidden" }}>
        <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
          <Html html={html} />
        </View>
        {clipped ? (
          <View style={styles.fade} pointerEvents="none">
            {[0.15, 0.35, 0.55, 0.75, 0.92].map((o) => (
              <View key={o} style={{ flex: 1, backgroundColor: colors.card, opacity: o }} />
            ))}
          </View>
        ) : null}
      </View>
      {long ? (
        <Pressable onPress={() => setOpen((v) => !v)} style={styles.more} hitSlop={6} accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <Text style={styles.moreText}>{open ? "Show less" : "Read more"}</Text>
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={colors.brand700} />
        </Pressable>
      ) : null}
    </View>
  );
}

export default function Course() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  // Which sections are open. Until the student taps one, the section with the next lesson (or else the first) is open.
  const [openIds, setOpenIds] = useState(null);

  const load = useCallback(async () => {
    const result = await api.course(String(id));
    if (result.ok) {
      setData(result.data);
      setError("");
    } else setError(result.data?.error ?? "Something went wrong.");
  }, [id]);

  // Reloads when you come back from a lesson, so the ticks and the percentage are up to date.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const open = (lessonId) => router.push(`/lesson/${lessonId}`);
  const startId = data ? (data.sections.find((s) => s.lessons.some((l) => l.id === data.nextLessonId)) ?? data.sections[0])?.id : null;
  const isOpen = (sectionId) => (openIds ? openIds.has(sectionId) : sectionId === startId);
  const toggle = (sectionId) =>
    setOpenIds((prev) => {
      const next = new Set(prev ?? (startId ? [startId] : []));
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  const finished = data && data.progress.total > 0 && data.progress.done === data.progress.total;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <TopBar title="Course overview" />
      {!data && !error ? (
        <View style={{ flex: 1, overflow: "hidden" }}><CourseSkeleton /></View>
      ) : !data ? (
        <View style={styles.center}>
          <Text style={styles.message}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
          <View style={styles.cover}>
            {data.course.thumbnail ? <Image source={{ uri: data.course.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          </View>
          <View style={styles.head}>
            <Text style={styles.creator}>{data.course.creatorName}</Text>
            <Text style={styles.title}>{data.course.title}</Text>
            {data.course.subtitle ? <Text style={styles.subtitle}>{data.course.subtitle}</Text> : null}
            <View style={styles.progressRow}>
              <Text style={styles.progressText}>
                {data.progress.done} of {data.progress.total} lessons
              </Text>
              <Text style={styles.progressPercent}>{data.progress.percent}%</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${data.progress.percent}%` }]} />
            </View>
            {data.nextLessonId ? (
              <View style={{ marginTop: 16 }}>
                <Button icon="play" title={data.progress.done ? "Continue learning" : "Start course"} onPress={() => open(data.nextLessonId)} />
              </View>
            ) : null}
          </View>

          {/* The certificate stays valid, but the card is only shown while every lesson is complete (as on the website). */}
          {data.certificate && finished ? <CertificateCard certificate={data.certificate} /> : null}

          <View style={styles.contentHead}>
            <Text style={styles.heading}>Course content</Text>
            <Text style={styles.summary}>
              {[
                `${data.sections.length} ${data.sections.length === 1 ? "section" : "sections"}`,
                `${data.progress.total} ${data.progress.total === 1 ? "lesson" : "lessons"}`,
                totalTime(data.sections.flatMap((s) => s.lessons).reduce((n, l) => n + (l.durationSec ?? 0), 0)),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </View>
          <View style={styles.list}>
            {data.sections.map((s, i) => {
              const expanded = isOpen(s.id);
              return (
                <View key={s.id} style={i > 0 && styles.sectionLine}>
                  <Pressable onPress={() => toggle(s.id)} style={({ pressed }) => [styles.sectionHead, pressed && { backgroundColor: colors.surface }]} accessibilityRole="button" accessibilityState={{ expanded }}>
                    <Ring done={s.done} total={s.lessons.length} locked={s.locked} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionTitle} numberOfLines={2}>
                        {s.title}
                      </Text>
                      <Text style={styles.sectionSub} numberOfLines={2}>
                        {s.locked ? s.lockText : `${s.done} of ${s.lessons.length} done`}
                      </Text>
                    </View>
                    <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={20} color={colors.faint} />
                  </Pressable>
                  {expanded ? (
                    <View style={styles.lessons}>
                      {s.lessons.map((l, j) => (
                        <Lesson key={l.id} lesson={l} last={j === s.lessons.length - 1} onOpen={() => open(l.id)} />
                      ))}
                      {s.lessons.length === 0 ? <Text style={styles.empty}>No lessons yet.</Text> : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

          {data.course.description ? <About html={data.course.description} /> : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  message: { fontSize: 15, color: colors.muted, textAlign: "center" },
  cover: { aspectRatio: 16 / 9, backgroundColor: colors.border },
  head: { backgroundColor: colors.card, padding: 16, paddingHorizontal: 12 },
  creator: { fontSize: 12, fontWeight: "700", color: colors.brand600, letterSpacing: 0.8, textTransform: "uppercase" },
  title: { fontSize: 22, fontWeight: "700", color: colors.text, marginTop: 4, lineHeight: 28 },
  subtitle: { fontSize: 15, color: colors.muted, marginTop: 4, lineHeight: 21 },
  progressRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16 },
  progressText: { fontSize: 13, color: colors.textMuted },
  progressPercent: { fontSize: 13, fontWeight: "700", color: colors.brand600 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.fill, overflow: "hidden", marginTop: 8 },
  fill: { height: 8, backgroundColor: colors.brand600, borderRadius: 4 },
  contentHead: { paddingHorizontal: 12, paddingTop: 24, paddingBottom: 10 },
  heading: { fontSize: 18, fontWeight: "700", color: colors.text },
  summary: { fontSize: 13, color: colors.subtle, marginTop: 3 },
  // Course content and About are cards like the ones on the Courses tab: inset, rounded, no border, a soft shadow.
  list: { backgroundColor: colors.card, marginHorizontal: 12, borderRadius: 8, overflow: "hidden", boxShadow: colors.cardShadow },
  sectionLine: { borderTopWidth: 1, borderTopColor: colors.fill },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  ring: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  ringText: { fontSize: 12, fontWeight: "700", color: colors.textSoft },
  sectionTitle: { fontSize: 15.5, fontWeight: "600", color: colors.text, lineHeight: 21 },
  sectionSub: { fontSize: 12.5, color: colors.subtle, marginTop: 2 },
  lessons: { backgroundColor: colors.fillSoft, borderTopWidth: 1, borderTopColor: colors.fill },
  lesson: { flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 16, paddingRight: 16, paddingVertical: 12 },
  lessonLine: { borderBottomWidth: 1, borderBottomColor: colors.fill },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  checkDone: { backgroundColor: colors.success, borderColor: colors.success },
  checkLocked: { borderWidth: 0, backgroundColor: colors.fill },
  typeIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  lessonTitle: { fontSize: 15, color: colors.text, lineHeight: 20 },
  lessonMeta: { fontSize: 12.5, color: colors.subtle, marginTop: 2 },
  empty: { fontSize: 14, color: colors.subtle, paddingHorizontal: 24, paddingVertical: 14 },
  about: { backgroundColor: colors.card, marginTop: 24, marginHorizontal: 12, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 16, borderRadius: 8, boxShadow: colors.cardShadow },
  divider: { height: 1, backgroundColor: colors.fill, marginTop: 12, marginBottom: 12 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 80 },
  more: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginTop: 12 },
  moreText: { fontSize: 15, fontWeight: "600", color: colors.brand700 },
  cert: { backgroundColor: colors.brand50, marginTop: 12, marginHorizontal: 12, padding: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.brand100, gap: 14 },
  certHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  certIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand600, alignItems: "center", justifyContent: "center" },
  certTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  certText: { fontSize: 13.5, color: colors.textMuted, marginTop: 2, lineHeight: 19 },
  certActions: { flexDirection: "row", gap: 8 },
  certMain: { flex: 1, height: 42, borderRadius: 21, backgroundColor: colors.brand600, alignItems: "center", justifyContent: "center" },
  certMainText: { fontSize: 14.5, fontWeight: "600", color: colors.onBrand },
  certCopy: { flexDirection: "row", alignItems: "center", gap: 6, height: 42, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  certCopyText: { fontSize: 14, fontWeight: "600", color: colors.text },
}));
