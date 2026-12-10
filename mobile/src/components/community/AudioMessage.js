import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Text } from "@/components/Text";
import { colors } from "@/theme";

// Only one voice note or song plays at a time: starting one pauses the one before.
let current = null;
let modeSet = false;

function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// An audio file in a chat message, played right in the bubble: play/pause, a bar to see and move the position, and the time.
export function AudioMessage({ url, name, mine, onLongPress }) {
  const player = useAudioPlayer(url, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [width, setWidth] = useState(0);

  useEffect(
    () => () => {
      if (current === player) current = null;
    },
    [player],
  );

  function toggle() {
    if (status.playing) return player.pause();
    if (!modeSet) {
      modeSet = true;
      setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    }
    if (current && current !== player) {
      try {
        current.pause();
      } catch {}
    }
    current = player;
    // After it reaches the end, play again from the start.
    if (status.duration && status.currentTime >= status.duration - 0.25) player.seekTo(0);
    player.play();
  }

  function seek(e) {
    if (!width || !status.duration) return;
    const at = Math.min(1, Math.max(0, e.nativeEvent.locationX / width)) * status.duration;
    player.seekTo(at);
  }

  const progress = status.duration ? Math.min(1, status.currentTime / status.duration) : 0;
  const loading = !status.isLoaded || (status.isBuffering && status.playing);
  const fg = mine ? "#fff" : colors.brand600;
  const track = mine ? "rgba(255,255,255,0.35)" : "#cbd5e1";

  return (
    <View style={styles.row}>
      <Pressable onPress={toggle} onLongPress={onLongPress} delayLongPress={300} style={[styles.button, { backgroundColor: mine ? "rgba(255,255,255,0.22)" : colors.brand50 }]} hitSlop={6} accessibilityLabel={status.playing ? `Pause ${name}` : `Play ${name}`}>
        {loading && status.playing ? (
          <ActivityIndicator size="small" color={fg} />
        ) : (
          <Ionicons name={status.playing ? "pause" : "play"} size={22} color={fg} style={status.playing ? null : { marginLeft: 2 }} />
        )}
      </Pressable>
      <View style={{ flex: 1 }}>
        <Pressable onPress={seek} onLongPress={onLongPress} delayLongPress={300} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.hit} accessibilityLabel="Move the position">
          <View style={[styles.track, { backgroundColor: track }]}>
            <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: fg }]} />
          </View>
          <View style={[styles.knob, { left: Math.max(0, progress * width - 6), backgroundColor: fg }]} />
        </Pressable>
        <View style={styles.meta}>
          <Text style={[styles.time, { color: mine ? "rgba(255,255,255,0.85)" : "#64748b" }]}>
            {status.playing || status.currentTime > 0 ? clock(status.currentTime) : clock(status.duration)}
          </Text>
          <Text style={[styles.name, { color: mine ? "rgba(255,255,255,0.85)" : "#64748b" }]} numberOfLines={1}>
            {name}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, width: 230, paddingVertical: 4 },
  button: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  hit: { height: 22, justifyContent: "center" },
  track: { height: 4, borderRadius: 2, overflow: "hidden" },
  fill: { height: 4 },
  knob: { position: "absolute", width: 12, height: 12, borderRadius: 6, top: 5 },
  meta: { flexDirection: "row", alignItems: "center", gap: 8 },
  time: { fontSize: 12, fontVariant: ["tabular-nums"] },
  name: { flex: 1, fontSize: 12, textAlign: "right" },
});
