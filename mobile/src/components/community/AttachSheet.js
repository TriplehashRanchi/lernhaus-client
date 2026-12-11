import { useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

const OPTIONS = (colors) => [
  { id: "media", label: "Photos & videos", icon: "images-outline", tint: colors.purple, bg: colors.fill },
  { id: "document", label: "Document", icon: "document-text-outline", tint: colors.info, bg: colors.infoBg },
  { id: "audio", label: "Audio", icon: "musical-notes-outline", tint: colors.brand600, bg: colors.brand50 },
];

// What to send in a chat: a sheet that slides up from the bottom with Photos & videos, Document and Audio, and the
// limits underneath. `onPick` gets the option's id after the sheet has closed.
export function AttachSheet({ open, onClose, onPick }) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(open);
  const chosen = useRef(null);

  useEffect(() => {
    if (open) setShown(true);
    Animated.timing(slide, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: true }).start(({ finished }) => {
      if (!finished || open) return;
      setShown(false);
      // Open the picker only once the sheet is gone, so the two never overlap.
      if (chosen.current) {
        const id = chosen.current;
        chosen.current = null;
        onPick(id);
      }
    });
  }, [open, slide, onPick]);

  const pick = (id) => {
    chosen.current = id;
    onClose();
  };

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: slide }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + 16, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [320, 0] }) }] }]}>
        <View style={styles.handle} />
        <Text style={styles.title}>Send</Text>
        <View style={styles.grid}>
          {OPTIONS(colors).map((o) => (
            <Pressable key={o.id} onPress={() => pick(o.id)} style={({ pressed }) => [styles.option, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={o.label}>
              <View style={[styles.icon, { backgroundColor: o.bg }]}>
                <Ionicons name={o.icon} size={26} color={o.tint} />
              </View>
              <Text style={styles.label}>{o.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.hint}>Pictures, documents and audio up to 25 MB, videos up to 100 MB.</Text>
      </Animated.View>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: { backgroundColor: colors.backdrop },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 10, paddingHorizontal: 20 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 14 },
  title: { fontSize: 18, fontWeight: "700", color: colors.text, marginBottom: 18 },
  grid: { flexDirection: "row", justifyContent: "space-around" },
  option: { alignItems: "center", gap: 8, width: 96 },
  icon: { width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, fontWeight: "500", color: colors.text, textAlign: "center" },
  hint: { marginTop: 20, fontSize: 12.5, color: colors.subtle, textAlign: "center" },
}));
