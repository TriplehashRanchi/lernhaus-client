import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

// A page that is not built yet in the app.
export function ComingSoon({ icon, title, text }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.wrap}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={30} color={colors.brand600} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.text}>{text ?? "This is coming to the app soon."}</Text>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 8 },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  title: { fontSize: 20, fontWeight: "700", color: colors.text },
  text: { fontSize: 15, color: colors.muted, textAlign: "center", lineHeight: 22 },
}));
