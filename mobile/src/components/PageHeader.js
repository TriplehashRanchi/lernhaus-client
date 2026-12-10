import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { colors } from "@/theme";

// The title bar of a main (tab) page.
export function PageHeader({ title }) {
  return (
    <View style={styles.bar}>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 16, paddingVertical: 14, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { fontSize: 22, fontWeight: "700", color: colors.text },
});
