import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { QuestionsSkeleton } from "@/components/Skeleton";
import { Avatar } from "@/components/community/Avatar";
import { AskSheet } from "@/components/lesson/AskSheet";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/time";
import { createStyles, useColors } from "@/theme";

// One question in the list: who asked, the title and the start of the text, how many replies, and "Answered" once the
// coach has replied. Tapping it opens the question.
function QuestionCard({ q, onOpen }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel={q.title}
    >
      <Avatar name={q.author.name} url={q.author.avatarUrl} size={36} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={2}>
          {q.title}
        </Text>
        {q.excerpt ? (
          <Text style={styles.excerpt} numberOfLines={2}>
            {q.excerpt}
          </Text>
        ) : null}
        <View style={styles.meta}>
          <Text style={styles.author} numberOfLines={1}>
            {q.author.name}
          </Text>
          <Text style={styles.time}>· {timeAgo(q.createdAt)}</Text>
          {q.answered ? (
            <View style={styles.answered}>
              <Ionicons name="checkmark-circle" size={13} color={colors.successText} />
              <Text style={styles.answeredText}>Answered</Text>
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.count}>
        <Ionicons name="chatbubbles-outline" size={20} color={colors.subtle} />
        <Text style={styles.countText}>{q.replies}</Text>
      </View>
    </Pressable>
  );
}

// The Q&A tab under a lesson: "Ask a question", then the lesson's questions, newest first, ten at a time.
export function LessonQnA({ lessonId }) {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null); // { questions, total, page, pages } or { error }
  const [asking, setAsking] = useState(false); // the "Ask a question" sheet is open
  const [round, setRound] = useState(0); // bumped after asking, to read the list again

  // Read again whenever the lesson comes back into view (after asking, replying or removing).
  useFocusEffect(
    useCallback(() => {
      let live = true;
      api
        .questions(lessonId, page)
        .then(
          (res) =>
            live &&
            setData(
              res.ok
                ? res.data
                : { error: res.data?.error ?? "Could not load the questions." },
            ),
        );
      return () => {
        live = false;
      };
      // `round` is not read inside; changing it is what makes the list load again after asking.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lessonId, page, round]),
  );

  return (
    <View style={{ gap: 12 }}>
      <Button
        title="Ask a question"
        icon="add"
        size="small"
        onPress={() => setAsking(true)}
      />
      <AskSheet
        lessonId={lessonId}
        open={asking}
        onClose={() => setAsking(false)}
        onAsked={() => {
          setAsking(false);
          setPage(1);
          setRound((r) => r + 1);
        }}
      />
      {!data ? (
        <QuestionsSkeleton />
      ) : data.error ? (
        <Text style={styles.muted}>{data.error}</Text>
      ) : data.questions.length === 0 ? (
        <Text
          style={[styles.muted, { textAlign: "center", paddingVertical: 12 }]}
        >
          No questions on this chapter yet. Ask the first one.
        </Text>
      ) : (
        data.questions.map((q) => (
          <QuestionCard
            key={q.id}
            q={q}
            onOpen={() => router.push(`/question/${q.id}`)}
          />
        ))
      )}
      {data?.pages > 1 ? (
        <View style={styles.pager}>
          <Pressable
            onPress={() => setPage((p) => p - 1)}
            disabled={data.page <= 1}
            hitSlop={8}
            style={[styles.pageBtn, data.page <= 1 && { opacity: 0.35 }]}
            accessibilityLabel="Previous page"
          >
            <Ionicons name="chevron-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={styles.pageText}>
            Page {data.page} of {data.pages}
          </Text>
          <Pressable
            onPress={() => setPage((p) => p + 1)}
            disabled={data.page >= data.pages}
            hitSlop={8}
            style={[
              styles.pageBtn,
              data.page >= data.pages && { opacity: 0.35 },
            ]}
            accessibilityLabel="Next page"
          >
            <Ionicons name="chevron-forward" size={18} color={colors.text} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  muted: { fontSize: 14, color: colors.subtle },
  card: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 8,
    padding: 14,
    boxShadow: colors.cardShadow,
  },
  title: {
    fontSize: 15.5,
    fontWeight: "600",
    color: colors.text,
    lineHeight: 21,
  },
  excerpt: { fontSize: 14, color: colors.textMuted, marginTop: 3, lineHeight: 19 },
  meta: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 6,
    rowGap: 4,
    marginTop: 8,
  },
  author: { fontSize: 13, fontWeight: "600", color: colors.textSoft, maxWidth: 140 },
  time: { fontSize: 13, color: colors.subtle },
  answered: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.successSoft,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  answeredText: { fontSize: 11.5, fontWeight: "600", color: colors.successText },
  count: { alignItems: "center", gap: 2, paddingTop: 2 },
  countText: { fontSize: 12.5, color: colors.subtle },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingVertical: 4,
  },
  pageBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: `0px 1px 4px ${colors.shadow}`,
  },
  pageText: { fontSize: 13.5, color: colors.textMuted },
}));
