import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

// The open sheet's keyboard helpers, for the form inside it (see Panel).
const SheetContext = createContext(null);
export const useSheet = () => useContext(SheetContext);

// The open sheet. It is only mounted while open, so the form inside starts empty every time.
function Panel({ title, onClose, setBusy, busy, children }) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  // Android does not push a popup up for the keyboard, so the sheet makes room for it itself, and while the rich
  // text box is being typed in it scrolls that box into view above the keyboard.
  const [keyboard, setKeyboard] = useState(0);
  const scroller = useRef(null);
  const editorY = useRef(0);
  const inEditor = useRef(false);
  const showEditor = useCallback(
    () =>
      setTimeout(
        () =>
          scroller.current?.scrollTo({
            y: Math.max(0, editorY.current - 40),
            animated: true,
          }),
        60,
      ),
    [],
  );
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const shown = Keyboard.addListener("keyboardDidShow", (e) => {
      setKeyboard(e.endCoordinates.height);
      if (inEditor.current) showEditor();
    });
    const hidden = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboard(0);
      inEditor.current = false;
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [showEditor]);
  // The sheet slides up from below the screen while the page behind it fades to grey.
  const [rise] = useState(
    () => new Animated.Value(Dimensions.get("window").height),
  );
  useEffect(() => {
    Animated.spring(rise, {
      toValue: 0,
      damping: 22,
      stiffness: 180,
      useNativeDriver: true,
    }).start();
  }, [rise]);

  // Handed to the form: put `editorBox` on the view around the rich text box, `onEditorFocus` on the box, and
  // `onFieldFocus` on any other field; `setBusy(true)` while sending keeps the sheet from closing.
  const onLayout = useCallback(
    (e) => (editorY.current = e.nativeEvent.layout.y),
    [],
  );
  const onEditorFocus = useCallback(() => {
    inEditor.current = true;
    showEditor();
  }, [showEditor]);
  const onFieldFocus = useCallback(() => (inEditor.current = false), []);
  const sheet = useMemo(
    () => ({ setBusy, editorBox: { onLayout }, onEditorFocus, onFieldFocus }),
    [setBusy, onLayout, onEditorFocus, onFieldFocus],
  );

  return (
    <KeyboardAvoidingView
      style={[styles.wrap, { paddingBottom: keyboard }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Tapping the dimmed page above the sheet closes it. */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={busy ? undefined : onClose}
        accessibilityLabel="Close"
      />
      <Animated.View
        style={[
          styles.sheet,
          {
            paddingBottom: (keyboard ? 0 : insets.bottom) + 16,
            transform: [{ translateY: rise }],
          },
        ]}
      >
        <View style={styles.grabber} />
        <View style={styles.header}>
          <Text style={styles.heading}>{title}</Text>
          <Pressable
            onPress={onClose}
            disabled={busy}
            hitSlop={8}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={22} color={colors.subtle} />
          </Pressable>
        </View>
        <ScrollView
          ref={scroller}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          <SheetContext.Provider value={sheet}>
            {children}
          </SheetContext.Provider>
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

// A form in a sheet that slides up from the bottom: a grabber, the title and a close button, then the form, which
// scrolls. The form inside gets the sheet's keyboard helpers from useSheet().
export function FormSheet({ open, title, onClose, children }) {
  const styles = useStyles();
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={busy ? () => {} : onClose}
    >
      <View style={styles.backdrop}>
        {open ? (
          <Panel title={title} onClose={onClose} busy={busy} setBusy={setBusy}>
            {children}
          </Panel>
        ) : null}
      </View>
    </Modal>
  );
}

// Shared look for the fields inside these sheets.
export const useSheetStyles = createStyles((colors) => ({
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: { fontSize: 15, fontWeight: "600", color: colors.text },
  optional: { fontSize: 13, fontWeight: "400", color: colors.subtle },
  count: { fontSize: 12.5, color: colors.subtle },
  input: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15.5,
    color: colors.text,
  },
  invalid: { borderColor: colors.danger },
  error: { marginTop: 14, fontSize: 14, color: colors.danger },
}));

const useStyles = createStyles((colors) => ({
  backdrop: { flex: 1, backgroundColor: colors.backdrop },
  wrap: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "92%",
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  grabber: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    marginTop: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  heading: { fontSize: 18, fontWeight: "700", color: colors.text },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.fill,
  },
  body: { paddingHorizontal: 20, paddingTop: 8 },
}));
