import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, View } from "react-native";
import { Text } from "@/components/Text";
import { createStyles } from "@/theme";

const PAD = 10; // the space at the sides of the tabs
const GAP = 6; // between two tabs

// Tabs that share the width, like the Feed / Messages tabs of a channel: a light highlight slides to the chosen one,
// with the same spring as the bottom bar. tabs = [{ id, label }].
export function PillTabs({ tabs, current, onPick }) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  const slot = Math.max(0, tabs.findIndex((t) => t.id === current));
  const tabWidth = width ? (width - PAD * 2 - GAP * (tabs.length - 1)) / tabs.length : 0;
  const target = PAD + slot * (tabWidth + GAP);
  useEffect(() => {
    if (!tabWidth) return;
    if (!placed.current) {
      x.setValue(target); // first layout: put it in place without sliding
      placed.current = true;
      return;
    }
    Animated.spring(x, { toValue: target, friction: 8, tension: 70, useNativeDriver: true }).start();
  }, [target, tabWidth, x]);

  return (
    <View style={styles.tabs} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {tabWidth > 0 ? <Animated.View pointerEvents="none" style={[styles.highlight, { width: tabWidth, transform: [{ translateX: x }] }]} /> : null}
      {tabs.map((t) => {
        const on = current === t.id;
        return (
          <Pressable key={t.id} onPress={() => onPick(t.id)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <Text style={[styles.text, on && styles.textOn]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  tabs: { flexDirection: "row", gap: GAP, paddingHorizontal: PAD, paddingVertical: 6, backgroundColor: colors.card },
  highlight: { position: "absolute", left: 0, top: 6, bottom: 6, borderRadius: 999, backgroundColor: colors.brand50 },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 999 },
  text: { fontSize: 15, fontWeight: "600", color: colors.subtle },
  textOn: { color: colors.brand700 },
}));
