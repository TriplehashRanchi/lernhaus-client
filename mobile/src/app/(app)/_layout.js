import { View } from "react-native";
import { Text } from "@/components/Text";
import { Redirect, Stack } from "expo-router";
import { Button } from "@/components/Button";
import { useAuth } from "@/lib/auth";
import { AppStartSkeleton } from "@/components/Skeleton";
import { createStyles, useColors } from "@/theme";

// Everything behind the sign-in. While the saved session is being checked there is a spinner; with no session, the
// sign-in screen; when the server cannot be reached, a retry button.
export default function AppLayout() {
  const colors = useColors();
  const styles = useStyles();
  const { status, retry } = useAuth();
  if (status === "loading") {
    return (
      <AppStartSkeleton />
    );
  }
  if (status === "offline") {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>You are offline</Text>
        <Text style={styles.text}>We can&apos;t reach the server. Check your internet connection.</Text>
        <View style={{ width: 200, marginTop: 20 }}>
          <Button title="Try again" onPress={retry} />
        </View>
      </View>
    );
  }
  if (status === "out") return <Redirect href="/sign-in" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />;
}

const useStyles = createStyles((colors) => ({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.card, padding: 24 },
  title: { fontSize: 20, fontWeight: "600", color: colors.text },
  text: { fontSize: 15, color: colors.muted, textAlign: "center", marginTop: 8 },
}));
