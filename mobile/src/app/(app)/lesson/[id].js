import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Animated, Dimensions, Keyboard, Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/Text";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Button } from "@/components/Button";
import { Html } from "@/components/Html";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { SITE_URL } from "@/lib/config";
import { fileSize } from "@/lib/format";
import { BAR_HEIGHT, buildYouTubePlayerPage } from "@/lib/youtubePlayerPage";
import { downloadFile } from "@/lib/download";
import { LessonSkeleton } from "@/components/Skeleton";
import { LessonComments } from "@/components/lesson/LessonComments";
import { LessonQnA } from "@/components/lesson/LessonQnA";
import { CompletionModal } from "@/components/lesson/CompletionModal";
import { AudioLesson } from "@/components/lesson/AudioLesson";
import { PdfLesson } from "@/components/lesson/PdfLesson";
import { createStyles, useColors } from "@/theme";

const openUrl = (url) => url && WebBrowser.openBrowserAsync(url);

// The player sits in a tiny page that has the website's address (baseUrl), like on the website, because the video host
// only plays for its allowed sites. Like the website's VideoFrame, the page asks the player to say when the video has
// ended, and then tells the app ("ended"): the lesson completes itself.
const ENDED_SCRIPT = `
var P = window.PROVIDER, f = document.getElementById("v");
var ORIGINS = { BUNNY_STREAM: ["https://iframe.mediadelivery.net"], VIMEO: ["https://player.vimeo.com"], YOUTUBE: ["https://www.youtube-nocookie.com", "https://www.youtube.com"] };
function post(m) { try { f.contentWindow.postMessage(JSON.stringify(m), "*"); } catch (e) {} }
function listen() {
  if (P === "BUNNY_STREAM") post({ context: "player.js", version: "0.0.12", method: "addEventListener", value: "ended" });
  else if (P === "VIMEO") post({ method: "addEventListener", value: "finish" });
  else if (P === "YOUTUBE") post({ event: "listening", id: 1, channel: "widget" });
}
function ended(d) {
  if (!d || typeof d !== "object") return false;
  if (P === "BUNNY_STREAM") return d.context === "player.js" && d.event === "ended";
  if (P === "VIMEO") return d.event === "finish";
  if (d.event === "onStateChange") return d.info === 0;
  if (d.event === "infoDelivery") return d.info && d.info.playerState === 0;
  return false;
}
window.addEventListener("message", function (e) {
  if (e.source !== f.contentWindow || !(ORIGINS[P] || []).includes(e.origin)) return;
  var d = e.data;
  if (typeof d === "string") { try { d = JSON.parse(d); } catch (x) { return; } }
  if (d && (d.event === "ready" || d.event === "onReady")) listen();
  if (ended(d) && window.ReactNativeWebView) window.ReactNativeWebView.postMessage("ended");
});
f.addEventListener("load", function () { setTimeout(listen, 400); });
var src = window.SRC;
if (P === "YOUTUBE") src += "&enablejsapi=1&origin=" + encodeURIComponent(location.origin);
f.src = src;
`;
const player = (src, provider) =>
  `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head><body><iframe id="v" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe><script>window.SRC=${JSON.stringify(String(src)).replace(/</g, "\\u003c")};window.PROVIDER=${JSON.stringify(provider ?? "")};${ENDED_SCRIPT}</script></body></html>`;

function Notice({ text }) {
  const styles = useStyles();
  return (
    <View style={styles.notice}>
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

// What the lesson shows, by its type.
function Content({ lesson, onQuiz, onVideoEnded }) {
  const styles = useStyles();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const c = lesson.content;
  if (!c) return null;
  if (c.kind === "video") {
    if (!c.embedUrl) return <Notice text={c.notice ?? "This video is not available yet."} />;
    // A YouTube video gets our own controls bar under it (the same page as the website); the other players keep theirs.
    const youtubeId = c.provider === "YOUTUBE" ? /\/embed\/([A-Za-z0-9_-]{11})/.exec(c.embedUrl)?.[1] : null;
    const youtubePage = youtubeId ? buildYouTubePlayerPage({ videoId: youtubeId, origin: c.origin || SITE_URL }) : null;
    return (
      <View style={youtubePage ? { height: Math.round((width * 9) / 16) + BAR_HEIGHT, backgroundColor: "#000" } : styles.video}>
        <WebView
          originWhitelist={["*"]}
          source={{ html: youtubePage ?? player(c.embedUrl, c.provider), baseUrl: c.origin || SITE_URL }}
          onMessage={(e) => e.nativeEvent.data === "ended" && onVideoEnded?.()}
          style={{ flex: 1, backgroundColor: "#000" }}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={!youtubePage}
          javaScriptEnabled
          domStorageEnabled
        />
      </View>
    );
  }
  // A long text stops at half the screen and scrolls inside its box, so the title, tabs and comments stay close.
  if (c.kind === "text") {
    return (
      <View style={styles.textBox}>
        <Html html={c.html} look="website" maxHeight={Math.round(Dimensions.get("window").height * 0.5)} />
      </View>
    );
  }
  if (c.kind === "image") {
    return c.url ? <Image source={{ uri: c.url }} style={styles.image} contentFit="contain" /> : <Notice text="This image is not available." />;
  }
  if (c.kind === "link") {
    return (
      <View style={styles.pad}>
        <Button title="Open link" onPress={() => openUrl(c.url)} disabled={!c.url} />
      </View>
    );
  }
  // Audio plays and a PDF shows right here, like on the website.
  if (c.kind === "audio") return c.url ? <AudioLesson url={c.url} name={c.name} size={c.size} /> : <Notice text="This audio file is not available." />;
  if (c.kind === "pdf") return c.url ? <PdfLesson url={c.url} name={c.name} /> : <Notice text="This document is not available." />;
  // A quiz has no player, so it gets a box the same size as a video's, with the quiz icon and the Open quiz button.
  if (c.kind === "assignment") {
    return (
      <View style={styles.quizBox}>
        <View style={styles.quizIcon}>
          <Ionicons name="help-circle-outline" size={28} color={colors.brand600} />
        </View>
        <Text style={styles.quizTitle}>Quiz</Text>
        <Text style={styles.quizText}>{c.published ? "Complete it to finish the lesson." : "This quiz is not open yet."}</Text>
        {c.published ? (
          <View style={{ marginTop: 12 }}>
            <Button title="Open quiz" icon="play" size="small" onPress={onQuiz} />
          </View>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.pad}>
      <Notice text="This kind of lesson is not in the app yet. You can do it on the website." />
      <View style={{ marginTop: 12 }}>
        <Button title="Open on the website" onPress={() => openUrl(`${SITE_URL}/learn/${lesson.courseId}/${lesson.id}`)} />
      </View>
    </View>
  );
}

// "sa-1.pdf" -> "PDF", like the website.
const fileKind = (name) => (/\.([A-Za-z0-9]{1,5})$/.exec(name ?? "")?.[1] ?? "file").toUpperCase();

// One file in the Resources tab, like the website's: a document icon, the name, its type and size, and a round button
// that saves it on the phone under its own name.
function Resource({ file, last }) {
  const colors = useColors();
  const styles = useStyles();
  const [state, setState] = useState("idle"); // idle | busy | done
  async function save() {
    if (state === "busy") return;
    setState("busy");
    const res = await downloadFile({ url: file.url, name: file.name, mime: file.mime });
    if (res.ok) {
      setState("done");
      setTimeout(() => setState("idle"), 2500);
    } else {
      setState("idle");
      if (res.error) Alert.alert("Download failed", res.error);
    }
  }
  return (
    <View style={[styles.resource, !last && styles.resourceLine]}>
      <Ionicons name="document" size={34} color={colors.line} />
      <View style={{ flex: 1 }}>
        <Text style={styles.resName} numberOfLines={1}>
          {file.name}
        </Text>
        <Text style={styles.resMeta}>
          {fileKind(file.name)}
          {file.size ? ` · ${fileSize(file.size)}` : ""}
        </Text>
      </View>
      {file.url ? (
        <Pressable onPress={save} style={({ pressed }) => [styles.download, state === "done" && styles.downloadDone, (pressed || state === "busy") && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel={`Download ${file.name}`}>
          <Ionicons name={state === "done" ? "checkmark" : "download-outline"} size={20} color={colors.onBrand} />
        </Pressable>
      ) : (
        <Text style={styles.unavailable}>Unavailable</Text>
      )}
    </View>
  );
}

const TAB_PAD = 10; // the space at the sides of the tabs
const TAB_GAP = 6; // between two tabs

// The tabs under a lesson, as on the website: Description (with the comments under it), Resources and Q&A. They look like
// a community channel's Feed and Messages tabs: they share the width, and a light orange highlight slides to the chosen one.
function Tabs({ tab, onChange, resources }) {
  const styles = useStyles();
  const tabs = [
    { id: "description", label: "Description" },
    { id: "resources", label: resources ? `Resources (${resources})` : "Resources" },
    // Not on iPhone yet: see LessonQnA.ios.js.
    ...(Platform.OS === "ios" ? [] : [{ id: "qna", label: "Q&A" }]),
  ];
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const placed = useRef(false);
  const slot = Math.max(0, tabs.findIndex((t) => t.id === tab));
  const tabWidth = width ? (width - TAB_PAD * 2 - TAB_GAP * (tabs.length - 1)) / tabs.length : 0;
  const target = TAB_PAD + slot * (tabWidth + TAB_GAP);
  useEffect(() => {
    if (!tabWidth) return;
    if (!placed.current) {
      x.setValue(target); // first layout: put it in place without sliding
      placed.current = true;
      return;
    }
    Animated.spring(x, { toValue: target, friction: 8, tension: 70, useNativeDriver: true }).start();
  }, [target, tabWidth, x]);

  return (
    <View style={styles.tabs} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
      {tabWidth > 0 ? <Animated.View pointerEvents="none" style={[styles.tabHighlight, { width: tabWidth, transform: [{ translateX: x }] }]} /> : null}
      {tabs.map((t) => {
        const on = tab === t.id;
        return (
          <Pressable key={t.id} onPress={() => onChange(t.id)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <Text style={[styles.tabText, on && styles.tabTextOn]} numberOfLines={1}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function Lesson() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState(null); // null until the student picks one: then the lesson decides (see shown)
  const [typing, setTyping] = useState(false);
  const [celebrate, setCelebrate] = useState(null); // the congratulations popup, once the last lesson is done
  const [notice, setNotice] = useState(null); // "Lesson completed" after a video ends: { next } (the next lesson, or null)
  const seen = useRef(false);
  // The latest values, for the video ending later (it must not use stale ones).
  const live = useRef({ done: false, saving: false });
  useEffect(() => {
    live.current = { done: Boolean(lesson?.done), saving };
  });

  // While typing a comment the bottom buttons step aside, so they don't sit on top of the keyboard.
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  const load = useCallback(async () => {
    setLesson(null);
    setError("");
    const result = await api.lesson(String(id));
    if (result.ok) setLesson(result.data);
    else setError(result.data?.error ?? "Something went wrong.");
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Coming back from the quiz: pick up that the lesson is now complete, without a spinner.
  useFocusEffect(
    useCallback(() => {
      if (!seen.current) {
        seen.current = true;
        return;
      }
      api.lesson(String(id)).then((r) => r.ok && setLesson(r.data));
    }, [id])
  );

  // Next/previous replace this screen, so Back always returns to the course.
  const go = (lessonId) => router.replace(`/lesson/${lessonId}`);

  // Marks the lesson done or not done, then does what the website does: finishing the last lesson shows the
  // congratulations popup; otherwise "Mark as complete" moves on to the next open lesson. When the video ended (auto),
  // the student stays and is offered the next lesson.
  async function run(want, auto) {
    setSaving(true);
    const result = await api.complete(lesson.id, want);
    setSaving(false);
    if (!result.ok) {
      if (!auto) Alert.alert("Could not save", result.data?.error ?? "Please try again.");
      return;
    }
    setLesson((l) => ({ ...l, done: want }));
    const r = result.data;
    if (!want) return;
    if (r.finished) {
      setCelebrate({ name: r.studentName, course: r.courseTitle, thumbnail: r.courseThumbnail, lessons: r.lessonCount, durationMin: r.durationMin, code: r.certificateCode });
    } else if (auto) {
      setNotice({ next: r.nextLessonId ?? null });
    } else if (r.nextLessonId) {
      go(r.nextLessonId);
    }
  }

  const toggle = () => run(!lesson.done, false);

  // The video ended: complete the lesson, unless it already is.
  function videoEnded() {
    if (live.current.done || live.current.saving) return;
    run(true, true);
  }

  // On an open lesson, the complete button between Prev and Next (like the bar under a lesson on the website). A quiz
  // is completed by handing it in, so it only shows that it is done.
  const complete =
    lesson && !lesson.locked
      ? lesson.type === "ASSIGNMENT" ? (
          lesson.done ? (
            <View style={[styles.pill, styles.pillDone]}>
              <Ionicons name="checkmark-circle" size={16} color={colors.successText} />
              <Text style={[styles.pillText, styles.pillTextDone]}>Completed</Text>
            </View>
          ) : null
        ) : (
          <Pressable
            onPress={toggle}
            disabled={saving}
            style={({ pressed }) => [styles.pill, lesson.done && styles.pillDone, (pressed || saving) && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityState={{ checked: lesson.done, busy: saving }}
            accessibilityLabel={lesson.done ? "Completed. Tap to undo" : "Mark as complete"}
          >
            <Ionicons name={lesson.done ? "checkmark-circle" : "checkmark-circle-outline"} size={16} color={lesson.done ? colors.successText : colors.onBrand} />
            <Text style={[styles.pillText, lesson.done && styles.pillTextDone]}>{saving ? "Saving…" : lesson.done ? "Completed" : "Mark as complete"}</Text>
          </Pressable>
        )
      : null;

  // Prev / Next at the bottom, on an open lesson and on a locked one (so the student is never stuck there). With the
  // complete button in the middle, Prev and Next go to the two sides.
  const navBar =
    lesson && (lesson.previousLessonId || lesson.nextLessonId || complete) ? (
      <View style={[styles.footer, complete && styles.footerSides, typing && { display: "none" }]}>
        {lesson.previousLessonId ? (
          <Pressable onPress={() => go(lesson.previousLessonId)} hitSlop={8} style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.6 }]} accessibilityRole="button">
            <Ionicons name="chevron-back" size={18} color={colors.text} />
            <Text style={styles.navText}>Prev</Text>
          </Pressable>
        ) : complete ? (
          <View style={styles.navSpace} />
        ) : null}
        {complete}
        {lesson.nextLessonId ? (
          <Pressable onPress={() => go(lesson.nextLessonId)} hitSlop={8} style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.6 }]} accessibilityRole="button">
            <Text style={styles.navText}>Next</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.text} />
          </Pressable>
        ) : complete ? (
          <View style={styles.navSpace} />
        ) : null}
      </View>
    ) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }} edges={["bottom"]}>
      <TopBar title={lesson?.courseTitle ?? "Lesson"} onBack={() => (router.canGoBack() ? router.back() : router.replace("/courses"))} />
      {!lesson && !error ? (
        <View style={{ flex: 1, overflow: "hidden" }}><LessonSkeleton /></View>
      ) : !lesson ? (
        <View style={styles.center}>
          <Text style={styles.small}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : lesson.locked ? (
        <>
          <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{lesson.title}</Text>
            </View>
            {/* Like the website: a white box with a lock, "not open yet", and when it opens. */}
            <View style={styles.lockedPanel}>
              <View style={styles.lockBox} accessibilityRole="summary">
                <View style={styles.lockIcon}>
                  <Ionicons name="lock-closed" size={22} color={colors.faint} />
                </View>
                <Text style={styles.lockedTitle}>This lesson is not open yet</Text>
                {lesson.lockText ? <Text style={styles.lockedText}>{lesson.lockText}</Text> : null}
              </View>
            </View>
          </ScrollView>
          {navBar}
        </>
      ) : (
        <>
          <KeyboardAwareScrollView bottomOffset={12} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
            <Content lesson={lesson} onQuiz={() => router.push(`/quiz/${lesson.id}`)} onVideoEnded={videoEnded} />
            {/* The title on the full width; the complete button is in the bar at the bottom. */}
            <View style={styles.titleRow}>
              <Text style={styles.title}>{lesson.title}</Text>
            </View>
            {(() => {
              // The page opens on the description, unless only the resources have something (like the website).
              const shown = tab ?? (!lesson.description && lesson.resources.length ? "resources" : "description");
              return (
                <>
                  <Tabs tab={shown} onChange={setTab} resources={lesson.resources.length} />
                  <View style={styles.panel}>
                    {shown === "description" ? (
                      <>
                        {lesson.description ? (
                          <View style={styles.description}>
                            <Html html={lesson.description} look="website" />
                          </View>
                        ) : (
                          <Text style={styles.none}>No description for this chapter yet.</Text>
                        )}
                        <LessonComments key={lesson.id} lessonId={lesson.id} />
                      </>
                    ) : shown === "resources" ? (
                      lesson.resources.length ? (
                        <View style={[styles.card, { paddingVertical: 4 }]}>
                          {lesson.resources.map((r, i) => (
                            <Resource key={r.id} file={r} last={i === lesson.resources.length - 1} />
                          ))}
                        </View>
                      ) : (
                        <Text style={styles.none}>No resources for this chapter yet.</Text>
                      )
                    ) : (
                      <LessonQnA key={lesson.id} lessonId={lesson.id} />
                    )}
                  </View>
                </>
              );
            })()}
          </KeyboardAwareScrollView>
          {notice ? (
            <View style={styles.toast} accessibilityLiveRegion="polite">
              <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              <Text style={styles.toastText}>Lesson completed</Text>
              {notice.next ? (
                <Pressable onPress={() => go(notice.next)} hitSlop={6} style={styles.toastBtn} accessibilityRole="button">
                  <Text style={styles.toastBtnText}>Next lesson</Text>
                  <Ionicons name="chevron-forward" size={15} color={colors.onBrand} />
                </Pressable>
              ) : null}
              <Pressable onPress={() => setNotice(null)} hitSlop={8} accessibilityLabel="Close">
                <Ionicons name="close" size={18} color={colors.faint} />
              </Pressable>
            </View>
          ) : null}
          {navBar}
        </>
      )}
      <CompletionModal info={celebrate} onClose={() => setCelebrate(null)} />
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 6 },
  toast: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 12, marginBottom: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.card, boxShadow: `0px 4px 16px ${colors.shadow}` },
  toastText: { flex: 1, fontSize: 14.5, fontWeight: "600", color: colors.text },
  toastBtn: { flexDirection: "row", alignItems: "center", gap: 2, backgroundColor: colors.brand600, borderRadius: 999, paddingLeft: 12, paddingRight: 8, paddingVertical: 6 },
  toastBtnText: { fontSize: 13, fontWeight: "600", color: colors.onBrand },
  video: { aspectRatio: 16 / 9, backgroundColor: "#000" },
  image: { width: "100%", aspectRatio: 4 / 3, backgroundColor: colors.surface },
  pad: { paddingHorizontal: 12, paddingTop: 12 },
  // A text lesson sits on the grey page colour (no white box), full width like a video.
  textBox: { backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 12 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 4 },
  title: { flex: 1, fontSize: 20, fontWeight: "700", color: colors.text, lineHeight: 26 },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.brand600, borderWidth: 1, borderColor: colors.brand600 },
  pillDone: { backgroundColor: colors.successBg, borderColor: colors.successLine },
  pillText: { fontSize: 13, fontWeight: "600", color: colors.onBrand },
  pillTextDone: { color: colors.successText },
  navBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 6, paddingHorizontal: 4 },
  navText: { fontSize: 15, fontWeight: "600", color: colors.text },
  quizBox: { aspectRatio: 16 / 9, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  quizIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.card, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  quizTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  quizText: { fontSize: 14, color: colors.textMuted, textAlign: "center", marginTop: 2 },
  notice: { backgroundColor: colors.surface, padding: 16, borderRadius: 8, margin: 0 },
  noticeText: { fontSize: 15, color: colors.muted, textAlign: "center", lineHeight: 21 },
  small: { fontSize: 13, color: colors.muted, textAlign: "center" },
  lockedPanel: { flexGrow: 1, backgroundColor: colors.surface, padding: 12, marginTop: 12 },
  lockBox: { backgroundColor: colors.card, borderRadius: 8, boxShadow: colors.cardShadow, paddingHorizontal: 24, paddingVertical: 36, alignItems: "center" },
  lockIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.fill, alignItems: "center", justifyContent: "center" },
  lockedTitle: { fontSize: 17, fontWeight: "600", color: colors.text, marginTop: 12, textAlign: "center" },
  lockedText: { fontSize: 14, color: colors.subtle, marginTop: 4, textAlign: "center", lineHeight: 20 },
  tabs: { flexDirection: "row", gap: TAB_GAP, paddingHorizontal: TAB_PAD, paddingVertical: 6, marginTop: 8, backgroundColor: colors.card },
  tabHighlight: { position: "absolute", left: 0, top: 6, bottom: 6, borderRadius: 999, backgroundColor: colors.brand50 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 10, paddingHorizontal: 4, borderRadius: 999 },
  tabText: { fontSize: 15, fontWeight: "600", color: colors.subtle },
  tabTextOn: { color: colors.brand700 },
  // The grey area under the tabs reaches down to the bottom bar, however short the tab is.
  panel: { flexGrow: 1, backgroundColor: colors.surface, padding: 12, paddingBottom: 40, minHeight: 280 },
  card: { backgroundColor: colors.card, borderRadius: 8, padding: 14, boxShadow: colors.cardShadow },
  // As on the website: a white rounded box, no border or shadow, with roomy padding.
  description: { backgroundColor: colors.card, borderRadius: 8, padding: 20, boxShadow: colors.cardShadow },
  none: { fontSize: 14, color: colors.subtle, textAlign: "center", paddingVertical: 16 },
  resource: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  resourceLine: { borderBottomWidth: 1, borderBottomColor: colors.fill },
  resMeta: { fontSize: 13, color: colors.subtle, marginTop: 2 },
  download: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brand600, alignItems: "center", justifyContent: "center" },
  downloadDone: { backgroundColor: colors.success },
  unavailable: { fontSize: 12, color: colors.subtle },
  resName: { fontSize: 15, fontWeight: "600", color: colors.text },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 120, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card },
  footerSides: { justifyContent: "space-between", gap: 8 },
  navSpace: { width: 64 },
}));
