import { useEffect, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { Text } from "@/components/Text";
import { SITE_URL } from "@/lib/config";
import { createStyles, useColors } from "@/theme";

const COLORS = [
  "#7c3aed",
  "#a78bfa",
  "#f59e0b",
  "#fbbf24",
  "#10b981",
  "#ef4444",
  "#3b82f6",
  "#ec4899",
];
const hoursText = (min) =>
  min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min}m`;

// Paper pieces falling over the whole screen, like the website's.
function Confetti() {
  const { width, height } = Dimensions.get("window");
  const [pieces] = useState(() =>
    Array.from({ length: 60 }, (_, i) => ({
      id: i,
      left: Math.random() * width,
      size: 6 + Math.random() * 8,
      round: Math.random() > 0.6,
      color: COLORS[i % COLORS.length],
      dur: 2600 + Math.random() * 2200,
      delay: Math.random() * 900,
      drift: (Math.random() - 0.5) * 240,
      spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 720),
      fall: new Animated.Value(0),
    })),
  );
  useEffect(() => {
    pieces.forEach((p) =>
      Animated.timing(p.fall, {
        toValue: 1,
        duration: p.dur,
        delay: p.delay,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(),
    );
  }, [pieces]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p) => (
        <Animated.View
          key={p.id}
          style={{
            position: "absolute",
            top: -20,
            left: p.left,
            width: p.size,
            height: p.round ? p.size : p.size * 0.5,
            borderRadius: p.round ? p.size : 2,
            backgroundColor: p.color,
            opacity: p.fall.interpolate({
              inputRange: [0, 0.85, 1],
              outputRange: [1, 1, 0],
            }),
            transform: [
              {
                translateY: p.fall.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, height + 40],
                }),
              },
              {
                translateX: p.fall.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, p.drift],
                }),
              },
              {
                rotate: p.fall.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["0deg", `${p.spin}deg`],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}

// Shown when the student finishes the last lesson of a course, like the website's popup. `info` is null while closed,
// otherwise { name, course, thumbnail, lessons, durationMin, code } (code is empty when the course has no certificate,
// and then only "Continue" is offered).
export function CompletionModal({ info, onClose }) {
  const colors = useColors();
  const styles = useStyles();
  const link = info?.code ? `${SITE_URL}/certificates/${info.code}` : null;
  const open = (url) => WebBrowser.openBrowserAsync(url).catch(() => {});
  const linkedIn = () =>
    open(
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`,
    );

  return (
    <Modal
      visible={!!info}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <LinearGradient
            colors={["#f56d33", "#d4480f", "#9a3412"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.head}
          >
            <View
              style={[
                styles.dot,
                {
                  width: 176,
                  height: 176,
                  borderRadius: 88,
                  right: -48,
                  top: -48,
                },
              ]}
            />
            <View
              style={[
                styles.dot,
                {
                  width: 112,
                  height: 112,
                  borderRadius: 56,
                  left: -40,
                  top: 64,
                },
              ]}
            />
            <Pressable
              onPress={onClose}
              style={styles.close}
              hitSlop={8}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
            <LinearGradient
              colors={["#fcd34d", "#f59e0b"]}
              style={styles.trophy}
            >
              <Ionicons name="trophy" size={30} color="#fff" />
            </LinearGradient>
            <Text style={styles.title}>Congratulations, {info?.name}!</Text>
          </LinearGradient>

          <View style={styles.body}>
            <View style={styles.summary}>
              <View style={styles.row}>
                <View style={styles.thumb}>
                  {info?.thumbnail ? (
                    <Image
                      source={{ uri: info.thumbnail }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                  ) : (
                    <Ionicons
                      name="book-outline"
                      size={24}
                      color={colors.brand600}
                    />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.course}>{info?.course}</Text>
                  <Text style={styles.meta}>
                    {info?.lessons} {info?.lessons === 1 ? "lesson" : "lessons"}
                    {info?.durationMin
                      ? `   ${hoursText(info.durationMin)}`
                      : ""}
                  </Text>
                </View>
              </View>
              <View style={styles.doneRow}>
                <View style={styles.doneLabel}>
                  <Ionicons name="checkmark" size={16} color={colors.successText} />
                  <Text style={styles.doneText}>Completed</Text>
                </View>
                <Text style={styles.percent}>100%</Text>
              </View>
              <LinearGradient
                colors={["#f56d33", "#d4480f"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.bar}
              />
            </View>

            {link ? (
              <>
                <Pressable
                  onPress={() => open(`${link}?download=1`)}
                  style={({ pressed }) => [
                    styles.primary,
                    pressed && { opacity: 0.85 },
                  ]}
                  accessibilityRole="button"
                >
                  <Ionicons name="download-outline" size={20} color={colors.onBrand} />
                  <Text style={styles.primaryText}>Download certificate</Text>
                </Pressable>
                <View style={styles.pair}>
                  <Pressable
                    onPress={linkedIn}
                    style={({ pressed }) => [
                      styles.outline,
                      pressed && { backgroundColor: colors.fillSoft },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Share on LinkedIn"
                  >
                    <View style={styles.linkedIn}>
                      <Text style={styles.linkedInText}>in</Text>
                    </View>
                    <Text style={styles.outlineText}>Share</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => open(link)}
                    style={({ pressed }) => [
                      styles.outline,
                      pressed && { backgroundColor: colors.fillSoft },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="View certificate"
                  >
                    <Ionicons name="open-outline" size={19} color={colors.muted} />
                    <Text style={styles.outlineText}>View</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [
                  styles.primary,
                  pressed && { opacity: 0.85 },
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryText}>Continue</Text>
              </Pressable>
            )}
          </View>
        </View>
        {info ? <Confetti /> : null}
      </View>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  dialog: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: 12,
    overflow: "hidden",
  },
  head: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 28,
    overflow: "hidden",
  },
  dot: { position: "absolute", backgroundColor: "rgba(255,255,255,0.1)" },
  close: {
    position: "absolute",
    right: 12,
    top: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  trophy: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 6,
    borderColor: "rgba(255,255,255,0.2)",
  },
  title: {
    marginTop: 16,
    fontSize: 23,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
    lineHeight: 29,
  },
  body: { padding: 20, gap: 12 },
  summary: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.fillSoft,
    padding: 16,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: colors.brand100,
    alignItems: "center",
    justifyContent: "center",
  },
  course: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 21,
  },
  meta: { fontSize: 13.5, color: colors.subtle, marginTop: 2 },
  doneRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
    marginBottom: 6,
  },
  doneLabel: { flexDirection: "row", alignItems: "center", gap: 5 },
  doneText: { fontSize: 14, fontWeight: "600", color: colors.successText },
  percent: { fontSize: 14, fontWeight: "600", color: colors.brand600 },
  bar: { height: 8, borderRadius: 4 },
  primary: {
    height: 50,
    borderRadius: 8,
    backgroundColor: colors.brand600,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryText: { fontSize: 16, fontWeight: "600", color: colors.onBrand },
  pair: { flexDirection: "row", gap: 10 },
  outline: {
    flex: 1,
    height: 50,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  outlineText: { fontSize: 16, fontWeight: "600", color: colors.muted },
  linkedIn: {
    width: 20,
    height: 20,
    borderRadius: 4,
    backgroundColor: "#0a66c2",
    alignItems: "center",
    justifyContent: "center",
  },
  linkedInText: { fontSize: 11, fontWeight: "700", color: "#fff" },
}));
