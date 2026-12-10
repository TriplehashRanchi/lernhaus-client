import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { createVideoPlayer } from "expo-video";
import { Text } from "@/components/Text";

// Thumbnails already made, by video address, so scrolling back does not make them again.
const made = new Map(); // url -> VideoThumbnail | null (null when it could not be made)
const waiting = new Map(); // url -> Promise

function thumbnailFor(url) {
  if (made.has(url)) return Promise.resolve(made.get(url));
  if (!waiting.has(url)) {
    const player = createVideoPlayer(url);
    const job = player
      .generateThumbnailsAsync(0.5, { maxWidth: 480 })
      .then((list) => list?.[0] ?? null)
      .catch(() => null)
      .then((thumb) => {
        made.set(url, thumb);
        waiting.delete(url);
        try {
          player.release();
        } catch {}
        return thumb;
      });
    waiting.set(url, job);
  }
  return waiting.get(url);
}

// A video in a chat message: its first frame at the video's own shape, with a play button and the name and size.
export function VideoTile({ url, label, width, onPress, onLongPress }) {
  const [thumb, setThumb] = useState(() => made.get(url) ?? null);

  useEffect(() => {
    let live = true;
    thumbnailFor(url).then((t) => live && setThumb(t));
    return () => {
      live = false;
    };
  }, [url]);

  const ratio = thumb?.width ? thumb.height / thumb.width : 9 / 16;
  const height = Math.round(width * Math.min(1.35, Math.max(0.55, ratio)));

  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={300} style={[styles.tile, { width, height }]} accessibilityLabel={`Play ${label}`}>
      {thumb ? <Image source={thumb} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
      <View style={styles.play}>
        <Ionicons name="play" size={26} color="#fff" style={{ marginLeft: 3 }} />
      </View>
      <View style={styles.shade} />
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 12, backgroundColor: "#1e293b", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  play: { width: 54, height: 54, borderRadius: 27, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", zIndex: 1 },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 34, backgroundColor: "rgba(0,0,0,0.35)" },
  label: { position: "absolute", left: 10, right: 10, bottom: 8, fontSize: 12, color: "#fff" },
});
