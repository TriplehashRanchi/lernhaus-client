import { useCallback, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text, TextInput } from "@/components/Text";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/Button";
import { CourseCard } from "@/components/CourseCard";
import { api } from "@/lib/api";
import { SITE_URL } from "@/lib/config";
import { CoursesListSkeleton } from "@/components/Skeleton";
import { colors } from "@/theme";

const openSite = () => WebBrowser.openBrowserAsync(SITE_URL);

export default function MyCourses() {
  const router = useRouter();
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  // Search, like the website's "Search…" box: the course's title or the coach's name.
  const q = query.trim().toLowerCase();
  const shown =
    courses && q
      ? courses.filter((c) =>
          `${c.title} ${c.creatorName ?? ""}`.toLowerCase().includes(q),
        )
      : courses;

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
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.surface }}
      edges={["top"]}
    >
      <AppHeader title="Courses" />

      {courses === null && !error ? (
        <CoursesListSkeleton />
      ) : courses === null ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : (
        <>
          {courses.length ? (
            <View style={styles.searchWrap}>
              <View style={styles.search}>
                <Ionicons name="search" size={18} color="#64748b" />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search…"
                  placeholderTextColor="#64748b"
                  returnKeyType="search"
                  autoCorrect={false}
                  style={styles.searchInput}
                  accessibilityLabel="Search my courses"
                />
                {query ? (
                  <Pressable
                    onPress={() => setQuery("")}
                    hitSlop={8}
                    accessibilityLabel="Clear search"
                  >
                    <Ionicons name="close-circle" size={18} color="#94a3b8" />
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}
          <FlatList
            data={shown}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            keyExtractor={(c) => c.id}
            contentContainerStyle={{ padding: 16, gap: 16, flexGrow: 1 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                tintColor={colors.brand600}
              />
            }
            renderItem={({ item }) => (
              <Pressable
                onPress={() => router.push(`/course/${item.id}`)}
                style={({ pressed }) => pressed && { opacity: 0.9 }}
              >
                <CourseCard course={item} />
              </Pressable>
            )}
            ListEmptyComponent={
              q ? (
                <View style={styles.center}>
                  <Text style={styles.emptyTitle}>No courses found</Text>
                  <Text style={styles.emptyText}>
                    Nothing matches “{query.trim()}”.
                  </Text>
                </View>
              ) : (
                <View style={styles.center}>
                  <Text style={styles.emptyTitle}>No courses yet</Text>
                  <Text style={styles.emptyText}>
                    Courses you buy on the website show up here.
                  </Text>
                  <View style={{ width: 220, marginTop: 16 }}>
                    <Button title="Visit the website" onPress={openSite} />
                  </View>
                </View>
              )
            }
            ListFooterComponent={
              shown.length && !q ? (
                <View style={{ marginTop: 8 }}>
                  <Button
                    title="Browse more courses on the website"
                    variant="soft"
                    onPress={openSite}
                  />
                </View>
              ) : null
            }
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  searchWrap: { paddingHorizontal: 16, paddingTop: 12 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
  },
  searchInput: { flex: 1, height: 44, fontSize: 15.5, color: colors.text },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  emptyTitle: { fontSize: 20, fontWeight: "600", color: colors.text },
  emptyText: {
    fontSize: 15,
    color: colors.muted,
    textAlign: "center",
    marginTop: 6,
  },
});
