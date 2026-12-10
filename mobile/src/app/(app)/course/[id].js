import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { Html } from "@/components/Html";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { TYPE_LABEL, duration } from "@/lib/format";
import { CourseSkeleton } from "@/components/Skeleton";
import { colors } from "@/theme";

function Lesson({ lesson, onOpen }) {
  const meta = [TYPE_LABEL[lesson.type] ?? "Lesson", duration(lesson.durationSec)].filter(Boolean).join(" · ");
  return (
    <Pressable disabled={lesson.locked} onPress={onOpen} style={({ pressed }) => [styles.lesson, pressed && { backgroundColor: colors.surface }]}>
      <View style={[styles.dot, lesson.done && styles.dotDone]}>{lesson.done ? <Text style={styles.tick}>✓</Text> : null}</View>
      <View style={{ flex: 1, opacity: lesson.locked ? 0.5 : 1 }}>
        <Text style={styles.lessonTitle} numberOfLines={2}>
          {lesson.title}
        </Text>
        <Text style={styles.lessonMeta}>
          {meta}
          {lesson.resources ? ` · ${lesson.resources} resource${lesson.resources === 1 ? "" : "s"}` : ""}
        </Text>
      </View>
      {lesson.locked ? <Text style={styles.lock}>🔒</Text> : null}
    </Pressable>
  );
}

export default function Course() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <TopBar title={data?.course.title ?? "Course"} />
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
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${data.progress.percent}%` }]} />
            </View>
            <Text style={styles.percent}>
              {data.progress.done} of {data.progress.total} lessons · {data.progress.percent}% complete
            </Text>
            {data.nextLessonId ? (
              <View style={{ marginTop: 14 }}>
                <Button title={data.progress.done ? "Continue learning" : "Start course"} onPress={() => open(data.nextLessonId)} />
              </View>
            ) : null}
          </View>

          <Text style={styles.heading}>Course content</Text>
          {data.sections.map((s) => (
            <View key={s.id} style={styles.section}>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle} numberOfLines={2}>
                  {s.title}
                </Text>
                <Text style={styles.sectionCount}>
                  {s.done}/{s.lessons.length}
                </Text>
              </View>
              {s.locked ? <Text style={styles.lockText}>🔒 {s.lockText}</Text> : null}
              {s.lessons.map((l) => (
                <Lesson key={l.id} lesson={l} onOpen={() => open(l.id)} />
              ))}
            </View>
          ))}

          {data.course.description ? (
            <View style={styles.about}>
              <Text style={styles.heading2}>About this course</Text>
              <Html html={data.course.description} />
            </View>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  message: { fontSize: 15, color: colors.muted, textAlign: "center" },
  cover: { aspectRatio: 16 / 9, backgroundColor: "#e2e8f0" },
  head: { backgroundColor: "#fff", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  creator: { fontSize: 13, color: colors.muted },
  title: { fontSize: 22, fontWeight: "700", color: colors.text, marginTop: 2, lineHeight: 28 },
  subtitle: { fontSize: 15, color: colors.muted, marginTop: 4, lineHeight: 21 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden", marginTop: 14 },
  fill: { height: 6, backgroundColor: colors.brand600, borderRadius: 3 },
  percent: { fontSize: 12, color: colors.muted, marginTop: 6 },
  heading: { fontSize: 18, fontWeight: "700", color: colors.text, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8 },
  section: { backgroundColor: "#fff", borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, marginBottom: -1 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: colors.surface },
  sectionTitle: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.text },
  sectionCount: { fontSize: 13, color: colors.muted },
  lockText: { fontSize: 13, color: colors.muted, paddingHorizontal: 16, paddingVertical: 8 },
  lesson: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.border },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  dotDone: { backgroundColor: colors.success, borderColor: colors.success },
  tick: { color: "#fff", fontSize: 13, fontWeight: "700", lineHeight: 16 },
  lessonTitle: { fontSize: 15, color: colors.text, lineHeight: 20 },
  lessonMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  lock: { fontSize: 14 },
  about: { backgroundColor: "#fff", marginTop: 20, padding: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  heading2: { fontSize: 18, fontWeight: "700", color: colors.text, marginBottom: 8 },
});
