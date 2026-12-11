import { View } from "react-native";
import { Text } from "@/components/Text";
import { createStyles } from "@/theme";

// The title bar of a main (tab) page.
export function PageHeader({ title }) {
  const styles = useStyles();
  return (
    <View style={styles.bar}>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  bar: { paddingHorizontal: 12, paddingVertical: 14, backgroundColor: colors.card },
  title: { fontSize: 22, fontWeight: "700", color: colors.text },
}));
