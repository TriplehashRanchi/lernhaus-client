import * as WebBrowser from "expo-web-browser";
import { Text } from "@/components/Text";
import { useColors } from "@/theme";

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,:;"')\]!?])/g;

// Plain text in which web addresses can be tapped (they open in the browser). Text can be selected and copied unless
// `selectable` is false (a chat message, where a long press opens the message menu instead).
export function LinkText({ children, style, numberOfLines, onTextLayout, selectable }) {
  const colors = useColors();
  const text = String(children ?? "");
  const parts = text.split(URL_RE);
  return (
    <Text style={style} numberOfLines={numberOfLines} onTextLayout={onTextLayout} selectable={selectable ?? !numberOfLines}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <Text key={i} style={{ color: colors.brand600 }} onPress={() => WebBrowser.openBrowserAsync(part)}>
            {part}
          </Text>
        ) : (
          part
        )
      )}
    </Text>
  );
}
