import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { CourseCard } from "@/components/CourseCard";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { SITE_URL } from "@/lib/config";
import { colors } from "@/theme";

const openSite = () => WebBrowser.openBrowserAsync(SITE_URL);

export default function MyCourses() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const result = await api.courses();
    if (result.ok) {
      setCourses(result.data.courses ?? []);
      setError("");
    } else setError(result.data?.error ?? "Something went wrong.");
  }, []);

  // Reloads every time this screen comes back into view, so progress is current after a lesson.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function menu() {
    Alert.alert(user?.email ?? "Account", undefined, [
      { text: "Log out", style: "destructive", onPress: signOut },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  const initial = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top"]}>
      <View style={styles.header}>
        <Image source={require("../../../assets/logo.png")} style={styles.logo} contentFit="contain" />
        <Pressable onPress={menu} style={styles.avatar} accessibilityLabel="Account menu">
          <Text style={styles.avatarText}>{initial}</Text>
        </Pressable>
      </View>

      {courses === null && !error ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand600} size="large" />
        </View>
      ) : courses === null ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : (
        <FlatList
          data={courses}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: 16, gap: 16, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand600} />}
          ListHeaderComponent={courses.length ? <Text style={styles.heading}>My courses</Text> : null}
          renderItem={({ item }) => (
            <Pressable onPress={() => router.push(`/course/${item.id}`)} style={({ pressed }) => pressed && { opacity: 0.9 }}>
              <CourseCard course={item} />
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>No courses yet</Text>
              <Text style={styles.emptyText}>Courses you buy on the website show up here.</Text>
              <View style={{ width: 220, marginTop: 16 }}>
                <Button title="Visit the website" onPress={openSite} />
              </View>
            </View>
          }
          ListFooterComponent={
            courses.length ? (
              <View style={{ marginTop: 8 }}>
                <Button title="Browse more courses on the website" variant="soft" onPress={openSite} />
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 10, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: colors.border },
  logo: { width: 140, height: 27 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.brand700, fontWeight: "700", fontSize: 16 },
  heading: { fontSize: 22, fontWeight: "700", color: colors.text, marginBottom: 4 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyTitle: { fontSize: 20, fontWeight: "600", color: colors.text },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: "center", marginTop: 6 },
});
