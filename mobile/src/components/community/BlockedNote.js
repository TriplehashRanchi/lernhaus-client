import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/Text";
import { unhideAuthor } from "@/lib/hidden-authors";
import { createStyles, useColors } from "@/theme";

// One line for each blocked author ("You blocked Ann"), with Unblock.
export function BlockedNote({ names }) {
  const colors = useColors();
  const styles = useStyles();
  return names.map((name) => (
    <View key={name} style={styles.box}>
      <Ionicons name="ban-outline" size={18} color={colors.subtle} />
      <Text style={styles.text}>You blocked {name}. Their posts and messages are hidden.</Text>
      <Pressable onPress={() => unhideAuthor(name)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Unblock ${name}`}>
        <Text style={styles.unblock}>Unblock</Text>
      </Pressable>
    </View>
  ));
}

const useStyles = createStyles((colors) => ({
  box: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.fill },
  text: { flex: 1, fontSize: 13.5, lineHeight: 19, color: colors.textSoft },
  unblock: { fontSize: 14, fontWeight: "700", color: colors.brand600 },
}));
