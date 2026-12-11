import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Image } from "expo-image";
import { createStyles, useColors } from "@/theme";

const states = (colors) => ({
  "not-started": { label: "Not started", bg: colors.fill, fg: colors.muted },
  "in-progress": { label: "In progress", bg: colors.brand600, fg: colors.onBrand },
  completed: { label: "Completed", bg: colors.successSoft, fg: colors.successText },
});

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// One course in My courses: picture, creator, title, how many sections and lessons, and how far along the student is.
export function CourseCard({ course }) {
  const colors = useColors();
  const styles = useStyles();
  const STATE = states(colors);
  const state = STATE[course.state] ?? STATE["not-started"];
  return (
    <View style={styles.card}>
      <View style={styles.frame}>
        <View style={styles.picture}>
          {course.thumbnail ? (
            <Image
              source={{ uri: course.thumbnail }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={150}
            />
          ) : null}
          <View style={[styles.badge, { backgroundColor: state.bg }]}>
            <Text style={[styles.badgeText, { color: state.fg }]}>
              {state.label}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.creator} numberOfLines={1}>
          {course.creatorName}
        </Text>
        <Text style={styles.title} numberOfLines={2}>
          {course.title}
        </Text>
        <Text style={styles.meta}>
          {plural(course.sections, "section", "sections")} ·{" "}
          {plural(course.lessons, "lesson", "lessons")}
        </Text>
        <View
          style={styles.track}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: course.percent }}
        >
          <View style={[styles.fill, { width: `${course.percent}%` }]} />
        </View>
        <Text style={styles.percent}>{course.percent}% complete</Text>
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  // No border: a soft shadow lifts the card off the grey page.
  card: { backgroundColor: colors.card, borderRadius: 8, boxShadow: colors.cardShadow },
  // The picture sits inside the card with even space around it (lined up with the text) and its own rounded corners.
  frame: { paddingHorizontal: 14, paddingTop: 14 },
  picture: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: colors.border,
    borderRadius: 8,
    overflow: "hidden",
  },
  badge: {
    position: "absolute",
    right: 10,
    bottom: 10,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 12, fontWeight: "600" },
  body: { padding: 14, gap: 4 },
  creator: { fontSize: 13, color: colors.muted },
  title: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 22,
  },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: "hidden",
    marginTop: 10,
  },
  fill: { height: 6, backgroundColor: colors.brand600, borderRadius: 3 },
  percent: { fontSize: 12, color: colors.muted, marginTop: 4 },
}));
