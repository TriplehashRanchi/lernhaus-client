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
  const [focused, setFocused] = useState(false);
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
              <View style={[styles.search, focused && styles.searchOn]}>
                <Ionicons name="search" size={19} color={focused ? colors.brand600 : "#94a3b8"} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search your courses"
                  placeholderTextColor="#94a3b8"
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  selectionColor={colors.brand600}
                  cursorColor={colors.brand600}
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
                    <View style={styles.clear}>
                      <Ionicons name="close" size={13} color="#fff" />
                    </View>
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
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  searchWrap: { paddingHorizontal: 16, paddingTop: 12 },
  // White and borderless with the same soft shadow as the course cards; an orange outline while typing.
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: "#fff",
    boxShadow: "0px 2px 10px rgba(15, 23, 42, 0.08)",
  },
  searchOn: { borderColor: colors.brand600 },
  searchInput: { flex: 1, height: 46, fontSize: 15.5, color: colors.text },
  clear: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#94a3b8", alignItems: "center", justifyContent: "center" },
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
