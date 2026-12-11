import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Text } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

const MAX_BYTES = 2 * 1024 * 1024; // the website's limit for a question's picture

// Opens the photo library. Returns { uri, base64 }, { error } when the picture is too big, or null when nothing was chosen.
export async function choosePicture() {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.7,
    base64: true,
  });
  const a = res.canceled ? null : res.assets?.[0];
  if (!a?.base64) return null;
  if (a.base64.length * 0.75 > MAX_BYTES)
    return { error: "That picture is too big. Choose one under 2 MB." };
  return { uri: a.uri, base64: a.base64 };
}

// One optional picture: an "Add a picture" square, or the chosen picture with a button to take it away.
export function PicturePicker({ picture, onChange, onError, disabled }) {
  const colors = useColors();
  const styles = useStyles();
  async function pick() {
    const chosen = await choosePicture();
    if (chosen?.error) onError?.(chosen.error);
    else if (chosen) onChange(chosen);
  }

  if (picture) {
    return (
      <View style={styles.chosen}>
        <Image
          source={{ uri: picture.uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          accessibilityLabel="Chosen picture"
        />
        <Pressable
          onPress={() => onChange(null)}
          disabled={disabled}
          style={styles.remove}
          hitSlop={8}
          accessibilityLabel="Remove picture"
        >
          <Ionicons name="close" size={16} color="#fff" />
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable
      onPress={pick}
      disabled={disabled}
      style={({ pressed }) => [
        styles.add,
        pressed && { backgroundColor: colors.brand50 },
      ]}
      accessibilityRole="button"
      accessibilityLabel="Add a picture"
    >
      <Ionicons name="image-outline" size={22} color={colors.brand600} />
      <Text style={styles.addText}>Add a picture</Text>
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  add: {
    width: 112,
    height: 88,
    borderRadius: 8,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  addText: { fontSize: 12.5, fontWeight: "600", color: colors.textMuted },
  chosen: {
    width: 112,
    height: 88,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: colors.border,
  },
  remove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
}));
