import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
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
import { LessonSkeleton } from "@/components/Skeleton";
import { colors } from "@/theme";

const openUrl = (url) => url && WebBrowser.openBrowserAsync(url);

// The player sits in a tiny page that has the website's address (baseUrl), like on the website, because the video host
// only plays for its allowed sites.
const player = (src) =>
  `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head><body><iframe src="${String(src).replace(/"/g, "&quot;")}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe></body></html>`;

function Notice({ text }) {
  return (
    <View style={styles.notice}>
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

// What the lesson shows, by its type.
function Content({ lesson, onQuiz }) {
  const c = lesson.content;
  if (!c) return null;
  if (c.kind === "video") {
    if (!c.embedUrl) return <Notice text={c.notice ?? "This video is not available yet."} />;
    return (
      <View style={styles.video}>
        <WebView
          originWhitelist={["*"]}
          source={{ html: player(c.embedUrl), baseUrl: c.origin || SITE_URL }}
          style={{ flex: 1, backgroundColor: "#000" }}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction
          javaScriptEnabled
          domStorageEnabled
        />
      </View>
    );
  }
  if (c.kind === "text") return <View style={styles.pad}><Html html={c.html} /></View>;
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
  if (c.kind === "audio" || c.kind === "pdf") {
    return (
      <View style={styles.pad}>
        {c.name ? <Text style={styles.fileName}>{c.name}{c.size ? ` · ${fileSize(c.size)}` : ""}</Text> : null}
        <Button title={c.kind === "audio" ? "Play audio" : "Open PDF"} onPress={() => openUrl(c.url)} disabled={!c.url} />
        {!c.url ? <Text style={styles.small}>This file is not available right now.</Text> : null}
      </View>
    );
  }
  if (c.kind === "assignment") {
    return (
      <View style={styles.pad}>
        <Notice text={c.published ? "This lesson is a quiz. Complete it to finish the lesson." : "This quiz is not open yet."} />
        {c.published ? <View style={{ marginTop: 12 }}><Button title="Open quiz" onPress={onQuiz} /></View> : null}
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

export default function Lesson() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const seen = useRef(false);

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

  async function toggle() {
    setSaving(true);
    const result = await api.complete(lesson.id, !lesson.done);
    setSaving(false);
    if (!result.ok) return Alert.alert("Could not save", result.data?.error ?? "Please try again.");
    setLesson((l) => ({ ...l, done: !l.done }));
  }

  // Next/previous replace this screen, so Back always returns to the course.
  const go = (lessonId) => router.replace(`/lesson/${lessonId}`);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }} edges={["top", "bottom"]}>
      <TopBar title={lesson?.title ?? "Lesson"} subtitle={lesson?.courseTitle} onBack={() => (router.canGoBack() ? router.back() : router.replace("/courses"))} />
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
        <View style={styles.center}>
          <Text style={{ fontSize: 40 }}>🔒</Text>
          <Text style={styles.lockedTitle}>This lesson is locked</Text>
          <Text style={styles.small}>{lesson.lockText}</Text>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
            <Content lesson={lesson} onQuiz={() => router.push(`/quiz/${lesson.id}`)} />
            <View style={styles.pad}>
              <Text style={styles.title}>{lesson.title}</Text>
              {lesson.description ? <Html html={lesson.description} /> : null}
            </View>
            {lesson.resources.length ? (
              <View style={styles.pad}>
                <Text style={styles.heading}>Resources ({lesson.resources.length})</Text>
                {lesson.resources.map((r) => (
                  <Pressable key={r.id} onPress={() => openUrl(r.url)} disabled={!r.url} style={styles.resource}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resName} numberOfLines={2}>{r.name}</Text>
                      {r.size ? <Text style={styles.small}>{fileSize(r.size)}</Text> : null}
                    </View>
                    <Text style={styles.open}>{r.url ? "Open" : "Unavailable"}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </ScrollView>
          <View style={styles.footer}>
            {lesson.type === "ASSIGNMENT" ? (
              lesson.done ? <Text style={styles.small}>Completed ✓</Text> : null
            ) : (
              <Button title={lesson.done ? "Completed ✓ (tap to undo)" : "Mark as complete"} variant={lesson.done ? "soft" : "solid"} onPress={toggle} loading={saving} />
            )}
            <View style={styles.nav}>
              <View style={{ flex: 1 }}>
                {lesson.previousLessonId ? <Button title="Previous" variant="soft" onPress={() => go(lesson.previousLessonId)} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                {lesson.nextLessonId ? <Button title="Next" variant="soft" onPress={() => go(lesson.nextLessonId)} /> : null}
              </View>
            </View>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 6 },
  video: { aspectRatio: 16 / 9, backgroundColor: "#000" },
  image: { width: "100%", aspectRatio: 4 / 3, backgroundColor: colors.surface },
  pad: { paddingHorizontal: 16, paddingTop: 16 },
  title: { fontSize: 20, fontWeight: "700", color: colors.text, marginBottom: 8, lineHeight: 26 },
  heading: { fontSize: 17, fontWeight: "700", color: colors.text, marginBottom: 8 },
  notice: { backgroundColor: colors.surface, padding: 16, borderRadius: 12, margin: 0 },
  noticeText: { fontSize: 15, color: colors.muted, textAlign: "center", lineHeight: 21 },
  fileName: { fontSize: 14, color: colors.text, marginBottom: 10 },
  small: { fontSize: 13, color: colors.muted, textAlign: "center" },
  lockedTitle: { fontSize: 20, fontWeight: "600", color: colors.text, marginTop: 8 },
  resource: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  resName: { fontSize: 15, color: colors.text },
  open: { fontSize: 14, fontWeight: "600", color: colors.brand700 },
  footer: { padding: 12, gap: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: "#fff" },
  nav: { flexDirection: "row", gap: 10 },
});
