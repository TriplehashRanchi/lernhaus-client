import { useEffect, useRef, useState } from "react";
import { Animated, Keyboard, Pressable, StyleSheet, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

const PAD = 7; // space inside the bar
const TAB_HEIGHT = 62; // each tab: icon and name
const GAP = 1; // space between the highlight and its neighbours
const SPRING = { friction: 8, tension: 70, useNativeDriver: true };

function Tab({ label, outline, solid, set, focused, onPress }) {
  const colors = useColors();
  const styles = useStyles();
  const Icon = set === "mci" ? MaterialCommunityIcons : Ionicons;
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label} style={styles.tab}>
      <Icon name={focused ? solid : outline} size={set === "mci" ? 23 : 21} color={focused ? colors.brand600 : colors.subtle} />
      <Text style={[styles.label, focused && styles.labelOn]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

// The bottom bar: a white bar with icons and names. A light orange highlight slides behind the selected tab.
// `tabs` gives each route's label and icons; routes not in it (or hidden) are left out.
export function TabBar({ state, descriptors, emitter, navigateToTab, tabs }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);

  const visible = state.routes.filter((route) => tabs[route.name] && !tabs[route.name].hidden);
  const current = state.routes[state.index];
  const slot = Math.max(0, visible.findIndex((route) => route.key === current.key));
  const tabWidth = width ? (width - PAD * 2) / visible.length : 0;
  const target = PAD + slot * tabWidth + GAP;

  const [x] = useState(() => new Animated.Value(0));
  const placed = useRef(false);
  useEffect(() => {
    if (!tabWidth) return;
    if (!placed.current) {
      x.setValue(target); // first layout: put it in place without sliding
      placed.current = true;
      return;
    }
    Animated.spring(x, { toValue: target, ...SPRING }).start();
  }, [target, tabWidth, x]);

  // While the keyboard is open (typing in a search box) the bar steps aside, so it doesn't sit on top of the keyboard
  // and cover the page.
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () => setKeyboard(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setKeyboard(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  if (keyboard) return null;

  // A screen can hide the bar (a full-height chat) with the option tabBarStyle: { display: "none" }.
  if (descriptors?.[current.key]?.options?.tabBarStyle?.display === "none") return null;

  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {tabWidth > 0 ? (
          <Animated.View pointerEvents="none" style={[styles.highlight, { width: tabWidth - GAP * 2, transform: [{ translateX: x }] }]} />
        ) : null}

        {visible.map((route) => {
          const tab = tabs[route.name];
          const focused = route.key === current.key;
          const onPress = () => {
            const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return <Tab key={route.key} label={tab.label} outline={tab.icon} solid={tab.iconOn} set={tab.set} focused={focused} onPress={onPress} />;
        })}
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  outer: { backgroundColor: colors.surface, paddingHorizontal: 10, paddingTop: 8 },
  bar: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: (TAB_HEIGHT + PAD * 2) / 2,
    padding: PAD,
  },
  tab: { flex: 1, height: TAB_HEIGHT, alignItems: "center", justifyContent: "center", gap: 3 },
  label: { fontSize: 11, fontWeight: "500", color: colors.subtle },
  labelOn: { fontWeight: "700", color: colors.brand600 },
  highlight: {
    position: "absolute",
    left: 0,
    top: PAD,
    height: TAB_HEIGHT,
    borderRadius: TAB_HEIGHT / 2,
    backgroundColor: colors.brand100,
  },
}));
