import { Modal, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { createStyles, useTheme } from "@/theme";

export const APPEARANCE = [
  { value: "system", label: "System", hint: "Same as your phone", icon: "phone-portrait-outline" },
  { value: "light", label: "Light", hint: "Always light", icon: "sunny-outline" },
  { value: "dark", label: "Dark", hint: "Always dark", icon: "moon-outline" },
];

export const appearanceLabel = (choice) => APPEARANCE.find((a) => a.value === choice)?.label ?? "System";

// Light, dark, or the same as the phone. The choice is kept on the phone and applies straight away.
export function AppearanceSheet({ open, onClose }) {
  const { colors, choice, setChoice } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} onPress={() => {}}>
          <View style={styles.grabber} />
          <Text style={styles.title}>Appearance</Text>
          {APPEARANCE.map((a) => {
            const on = a.value === choice;
            return (
              <Pressable
                key={a.value}
                onPress={() => {
                  setChoice(a.value);
                  onClose();
                }}
                style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && { opacity: 0.7 }]}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
              >
                <View style={[styles.icon, on && styles.iconOn]}>
                  <Ionicons name={a.icon} size={19} color={on ? colors.brand700 : colors.textSoft} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>{a.label}</Text>
                  <Text style={styles.hint}>{a.hint}</Text>
                </View>
                <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? colors.brand600 : colors.line} />
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: colors.backdrop },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, gap: 8 },
  grabber: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginTop: 10 },
  title: { fontSize: 18, fontWeight: "700", color: colors.text, paddingHorizontal: 4, paddingTop: 8, paddingBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  rowOn: { borderColor: colors.brand600, backgroundColor: colors.brand50 },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.fill },
  iconOn: { backgroundColor: colors.card },
  label: { fontSize: 15.5, fontWeight: "600", color: colors.text },
  hint: { fontSize: 13, color: colors.subtle, marginTop: 1 },
}));
