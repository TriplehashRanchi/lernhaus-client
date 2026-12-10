import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVideoPlayer, VideoView } from "expo-video";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function Player({ url }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls allowsFullscreen />;
}

// A video full screen, playing at once, with the usual controls. `url` is null when closed.
export function VideoModal({ url, onClose }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={Boolean(url)} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.screen}>
        {url ? <Player url={url} /> : null}
        <Pressable onPress={onClose} style={[styles.close, { top: insets.top + 10 }]} hitSlop={10} accessibilityLabel="Close video">
          <Ionicons name="close" size={26} color="#fff" />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000" },
  close: { position: "absolute", right: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
});
