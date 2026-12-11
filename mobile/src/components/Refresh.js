import { RefreshControl } from "react-native";
import { useColors } from "@/theme";

// Pull-down-to-refresh, styled the same on every screen: an orange arrow on a card-coloured circle (dark slate in dark
// mode) instead of Android's default grey. Use it as a list's `refreshControl`: <Refresh refreshing={…} onRefresh={…} />.
export function Refresh(props) {
  const colors = useColors();
  return <RefreshControl colors={[colors.brand600]} progressBackgroundColor={colors.card} tintColor={colors.brand600} {...props} />;
}
