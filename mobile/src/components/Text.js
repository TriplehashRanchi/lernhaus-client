import { StyleSheet, Text as RNText, TextInput as RNTextInput } from "react-native";

// The app's text. A custom font has one file per weight, so the weight in a style (fontWeight: "600") picks the file.
// Inter is the default; `family="jakarta"` uses Plus Jakarta Sans (the sign-in screens).
const FAMILIES = {
  inter: {
    "400": "Inter_400Regular",
    "500": "Inter_500Medium",
    "600": "Inter_600SemiBold",
    "700": "Inter_700Bold",
    "800": "Inter_800ExtraBold",
  },
  jakarta: {
    "400": "PlusJakartaSans_400Regular",
    "500": "PlusJakartaSans_500Medium",
    "600": "PlusJakartaSans_600SemiBold",
    "700": "PlusJakartaSans_700Bold",
    "800": "PlusJakartaSans_800ExtraBold",
  },
};
const WEIGHT = { normal: "400", bold: "700", "900": "800" };

function withFont(style, family = "inter") {
  const flat = StyleSheet.flatten(style) ?? {};
  const { fontWeight, ...rest } = flat;
  const w = String(fontWeight ?? "400");
  const files = FAMILIES[family] ?? FAMILIES.inter;
  return { ...rest, fontFamily: files[WEIGHT[w] ?? w] ?? files["400"] };
}

export function Text({ style, family, ...props }) {
  return <RNText {...props} style={withFont(style, family)} />;
}

export function TextInput({ style, family, ref, ...props }) {
  return <RNTextInput {...props} ref={ref} style={withFont(style, family)} />;
}
