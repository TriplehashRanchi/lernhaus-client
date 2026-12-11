import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { Text } from "@/components/Text";
import { fileSize } from "@/lib/format";
import { createStyles, useColors } from "@/theme";

const SPEEDS = [1, 1.25, 1.5, 2, 0.75];
const SKIP = 10; // seconds for the back and forward buttons

function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

// An audio lesson, played right on the lesson page (on the website it is the browser's audio player): play/pause, 10
// seconds back and forward, a bar to see and move the position, the time, and the speed. It keeps playing with the phone
// on silent. Finishing it does not complete the lesson (only a video does, like the website).
export function AudioLesson({ url, name, size }) {
  const colors = useColors();
  const styles = useStyles();
  const player = useAudioPlayer(url, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [width, setWidth] = useState(0);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  const duration = status.duration || 0;
  const at = status.currentTime || 0;
  const ended = duration > 0 && at >= duration - 0.25;

  function toggle() {
    if (status.playing) return player.pause();
    if (ended) player.seekTo(0); // after the end, play again from the start
    player.play();
  }
  const skip = (by) =>
    duration && player.seekTo(Math.min(duration, Math.max(0, at + by)));

  function seek(e) {
    if (!width || !duration) return;
    player.seekTo(
      Math.min(1, Math.max(0, e.nativeEvent.locationX / width)) * duration,
    );
  }

  function nextSpeed() {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    player.setPlaybackRate(next);
  }

  const progress = duration ? Math.min(1, at / duration) : 0;
  const loading = !status.isLoaded;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <Ionicons name="musical-notes" size={22} color={colors.brand600} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={2}>
            {name || "Audio"}
          </Text>
          {size ? <Text style={styles.size}>{fileSize(size)}</Text> : null}
        </View>
      </View>

      <Pressable
        onPress={seek}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={styles.hit}
        accessibilityRole="adjustable"
        accessibilityLabel="Position"
      >
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress * 100}%` }]} />
        </View>
        <View
          style={[styles.knob, { left: Math.max(0, progress * width - 7) }]}
        />
      </Pressable>
      <View style={styles.times}>
        <Text style={styles.time}>{clock(at)}</Text>
        <Text style={styles.time}>{duration ? clock(duration) : "--:--"}</Text>
      </View>

      <View style={styles.controls}>
        <Pressable
          onPress={nextSpeed}
          style={styles.speed}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Speed ${speed} times`}
        >
          <Text style={styles.speedText}>{speed}x</Text>
        </Pressable>
        <Pressable
          onPress={() => skip(-SKIP)}
          disabled={!duration}
          style={styles.round}
          hitSlop={6}
          accessibilityLabel="Back 10 seconds"
        >
          <Ionicons name="play-back" size={20} color={colors.textSoft} />
        </Pressable>
        <Pressable
          onPress={toggle}
          disabled={loading}
          style={({ pressed }) => [styles.play, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel={status.playing ? "Pause" : "Play"}
        >
          {loading ? (
            <Ionicons
              name="play"
              size={28}
              color={colors.onBrand}
              style={{ opacity: 0.5, marginLeft: 3 }}
            />
          ) : (
            <Ionicons
              name={status.playing ? "pause" : "play"}
              size={28}
              color={colors.onBrand}
              style={status.playing ? null : { marginLeft: 3 }}
            />
          )}
        </Pressable>
        <Pressable
          onPress={() => skip(SKIP)}
          disabled={!duration}
          style={styles.round}
          hitSlop={6}
          accessibilityLabel="Forward 10 seconds"
        >
          <Ionicons name="play-forward" size={20} color={colors.textSoft} />
        </Pressable>
        <View style={styles.speed} />
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  card: {
    margin: 12,
    marginBottom: 0,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    boxShadow: colors.cardShadow,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brand50,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontSize: 15, fontWeight: "600", color: colors.text },
  size: { fontSize: 12.5, color: colors.subtle, marginTop: 2 },
  hit: { marginTop: 18, height: 24, justifyContent: "center" },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  fill: { height: 5, backgroundColor: colors.brand600 },
  knob: {
    position: "absolute",
    top: 5,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.brand600,
  },
  times: { flexDirection: "row", justifyContent: "space-between" },
  time: { fontSize: 12, color: colors.subtle },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.fill,
    alignItems: "center",
    justifyContent: "center",
  },
  play: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.brand600,
    alignItems: "center",
    justifyContent: "center",
  },
  speed: {
    width: 52,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  speedText: { fontSize: 14, fontWeight: "700", color: colors.textSoft },
}));
