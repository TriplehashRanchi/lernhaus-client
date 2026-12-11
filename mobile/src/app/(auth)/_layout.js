import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/lib/auth";
import { useColors } from "@/theme";

// The sign-in screens. Someone who is already signed in goes straight to their courses.
export default function AuthLayout() {
  const colors = useColors();
  const { status } = useAuth();
  if (status === "in") return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.card } }} />;
}
