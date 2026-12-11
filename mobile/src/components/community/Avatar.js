import { View } from "react-native";
import { Image } from "expo-image";
import { Text } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

// A round picture, or the first letter of the name when there is none.
export function Avatar({ name, url, size = 40 }) {
  const colors = useColors();
  const styles = useStyles();
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={{ uri: url }} style={[box, styles.bg]} contentFit="cover" />;
  return (
    <View style={[box, styles.bg, styles.center]}>
      <Text style={{ fontSize: size * 0.42, fontWeight: "700", color: colors.brand700 }}>{(name || "?").trim().charAt(0).toUpperCase()}</Text>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  bg: { backgroundColor: colors.brand50 },
  center: { alignItems: "center", justifyContent: "center" },
}));
