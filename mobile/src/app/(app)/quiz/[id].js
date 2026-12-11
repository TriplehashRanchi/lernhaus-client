import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { Text, TextInput } from "@/components/Text";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { TopBar } from "@/components/TopBar";
import { api } from "@/lib/api";
import { QuizSkeleton } from "@/components/Skeleton";
import { createStyles, useColors } from "@/theme";

const draftKey = (attemptId) => `ap.quiz.${attemptId}`;
const clock =(s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
// `color` names the colour (a palette key), so it follows the look.
const STATUS = {
  PASSED: { label: "Passed", color: "success" },
  FAILED: { label: "Not passed", color: "danger" },
  REVIEW: { label: "Waiting for review", color: "brand700" },
};

function Choice({ text, image, picked, multiple, onPress, state }) {
  const colors = useColors();
  const styles = useStyles();
  // `state` (only when looking at a result): "right" | "wrong" | undefined
  const tone = state === "right" ? colors.success : state === "wrong" ? colors.danger : picked ? colors.brand600 : colors.border;
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={[styles.choice, { borderColor: tone, backgroundColor: picked ? colors.brand50 : colors.card }]}>
      <View style={[multiple ? styles.box : styles.radio, { borderColor: tone }, picked && { backgroundColor: tone }]}>{picked ? <Text style={styles.mark}>{multiple ? "✓" : ""}</Text> : null}</View>
      <View style={{ flex: 1, gap: 6 }}>
        {text ? <Text style={styles.choiceText}>{text}</Text> : null}
        {image ? <Image source={{ uri: image }} style={styles.choiceImage} contentFit="contain" /> : null}
      </View>
    </Pressable>
  );
}

// The questions of the attempt being answered.
function Attempt({ open, answers, setAnswers, secondsLeft }) {
  const colors = useColors();
  const styles = useStyles();
  const pick = (q, optionId) =>
    setAnswers((a) => {
      const now = a[q.id] ?? [];
      if (q.type === "single") return { ...a, [q.id]: [optionId] };
      return { ...a, [q.id]: now.includes(optionId) ? now.filter((x) => x !== optionId) : [...now, optionId] };
    });
  return (
    <>
      {secondsLeft !== null ? (
        <View style={[styles.timer, secondsLeft <= 60 && { backgroundColor: colors.dangerSoft }]}>
          <Text style={[styles.timerText, secondsLeft <= 60 && { color: colors.danger }]}>Time left {clock(secondsLeft)}</Text>
        </View>
      ) : null}
      {open.questions.map((q, i) => (
        <View key={q.id} style={styles.question}>
          <Text style={styles.qMeta}>
            Question {i + 1} · {q.marks} mark{q.marks === 1 ? "" : "s"}
            {q.type === "multiple" ? " · choose all that apply" : ""}
          </Text>
          {q.text ? <Text style={styles.qText}>{q.text}</Text> : null}
          {q.image ? <Image source={{ uri: q.image }} style={styles.qImage} contentFit="contain" /> : null}
          {q.type === "subjective" ? (
            <TextInput
              multiline
              value={answers[q.id] ?? ""}
              onChangeText={(t) => setAnswers((a) => ({ ...a, [q.id]: t }))}
              placeholder="Write your answer"
              placeholderTextColor={colors.faint}
              textAlignVertical="top"
              style={styles.textarea}
            />
          ) : (
            q.options.map((o) => <Choice key={o.id} text={o.text} image={o.image} multiple={q.type === "multiple"} picked={(answers[q.id] ?? []).includes(o.id)} onPress={() => pick(q, o.id)} />)
          )}
        </View>
      ))}
    </>
  );
}

// The last result, with each answer. The right answers show only when the app was sent them (when no more tries remain).
function Result({ result }) {
  const colors = useColors();
  const styles = useStyles();
  const s = STATUS[result.status] ?? STATUS.REVIEW;
  return (
    <>
      <View style={styles.summary}>
        <Text style={[styles.status, { color: colors[s.color] }]}>{s.label}</Text>
        {result.status !== "REVIEW" ? (
          <Text style={styles.score}>
            {result.score} / {result.total}
          </Text>
        ) : (
          <Text style={styles.muted}>Your written answers are being marked.</Text>
        )}
        {result.feedback ? <Text style={styles.feedback}>{result.feedback}</Text> : null}
      </View>
      {result.questions.map((q, i) => {
        const given = result.answers?.[q.id];
        const got = result.marks?.[q.id];
        return (
          <View key={q.id} style={styles.question}>
            <Text style={styles.qMeta}>
              Question {i + 1} · {got === null || got === undefined ? "awaiting marks" : `${got} / ${q.marks}`}
            </Text>
            {q.text ? <Text style={styles.qText}>{q.text}</Text> : null}
            {q.image ? <Image source={{ uri: q.image }} style={styles.qImage} contentFit="contain" /> : null}
            {q.type === "subjective" ? (
              <Text style={styles.answerBox}>{given || "No answer"}</Text>
            ) : (
              q.options.map((o) => {
                const picked = Array.isArray(given) && given.includes(o.id);
                const state = o.correct === undefined ? undefined : o.correct ? "right" : picked ? "wrong" : undefined;
                return <Choice key={o.id} text={o.text} image={o.image} multiple={q.type === "multiple"} picked={picked} state={state} />;
              })
            )}
          </View>
        );
      })}
    </>
  );
}

export default function Quiz() {
  const colors = useColors();
  const styles = useStyles();
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const endsAt = useRef(null);
  const sending = useRef(false);
  const loaded = useRef(null); // the attempt whose saved answers have been read
  const latest = useRef({});
  latest.current = { view, answers };

  const show = useCallback((next) => {
    endsAt.current = next.open?.secondsLeft != null ? Date.now() + next.open.secondsLeft * 1000 : null;
    setSecondsLeft(next.open?.secondsLeft ?? null);
    if (!next.open) {
      setAnswers({});
      setView(next);
      return;
    }
    // An attempt that is open again (the student left and came back): get the answers saved on this phone first.
    AsyncStorage.getItem(draftKey(next.open.id))
      .then((saved) => saved && setAnswers(JSON.parse(saved)))
      .catch(() => {})
      .finally(() => {
        loaded.current = next.open.id;
        setView(next);
      });
  }, []);

  // Saves the answers a moment after each change.
  useEffect(() => {
    const attempt = view?.open?.id;
    if (!attempt || loaded.current !== attempt) return;
    const t = setTimeout(() => AsyncStorage.setItem(draftKey(attempt), JSON.stringify(answers)).catch(() => {}), 400);
    return () => clearTimeout(t);
  }, [answers, view?.open?.id]);

  const load = useCallback(async () => {
    setError("");
    const result = await api.quiz(String(id));
    if (result.ok) show(result.data);
    else setError(result.data?.error ?? "Something went wrong.");
  }, [id, show]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = useCallback(async () => {
    const { view: v, answers: a } = latest.current;
    if (sending.current || !v?.open) return;
    sending.current = true;
    setBusy(true);
    const result = await api.submitQuiz(String(id), v.open.id, a);
    sending.current = false;
    setBusy(false);
    if (result.ok) {
      AsyncStorage.removeItem(draftKey(v.open.id)).catch(() => {});
      show(result.data);
    } else Alert.alert("Could not hand in", result.data?.error ?? "Please try again.");
  }, [id, show]);

  // The countdown. It hands the quiz in by itself at zero.
  useEffect(() => {
    if (endsAt.current === null) return;
    const t = setInterval(() => {
      const left = Math.max(0, Math.round((endsAt.current - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        clearInterval(t);
        submit();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [view?.open?.id, submit]);

  async function start() {
    setBusy(true);
    const result = await api.startQuiz(String(id));
    setBusy(false);
    if (result.ok) show(result.data);
    else Alert.alert("Could not start", result.data?.error ?? "Please try again.");
  }

  function confirmSubmit() {
    const open = view.open;
    const blank = open.questions.filter((q) => (q.type === "subjective" ? !(answers[q.id] ?? "").trim() : !(answers[q.id] ?? []).length)).length;
    Alert.alert("Hand in?", blank ? `${blank} question${blank === 1 ? " is" : "s are"} not answered. You cannot change your answers after handing in.` : "You cannot change your answers after handing in.", [
      { text: "Keep working", style: "cancel" },
      { text: "Hand in", onPress: submit },
    ]);
  }

  // Answers are kept on the phone, so leaving is safe. Only a timed quiz keeps counting down while away.
  const leave = () => {
    if (view?.open && secondsLeft !== null) return Alert.alert("Leave the quiz?", "Your answers are saved, but the timer keeps running.", [{ text: "Stay", style: "cancel" }, { text: "Leave", onPress: () => router.back() }]);
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["bottom"]}>
      <TopBar title="Quiz" onBack={leave} />
      {!view && !error ? (
        <View style={{ flex: 1, overflow: "hidden" }}><QuizSkeleton /></View>
      ) : !view ? (
        <View style={styles.center}>
          <Text style={styles.muted}>{error}</Text>
          <View style={{ width: 200, marginTop: 16 }}>
            <Button title="Try again" onPress={load} />
          </View>
        </View>
      ) : !view.ready ? (
        <View style={styles.center}>
          <Text style={styles.heading}>Not open yet</Text>
          <Text style={styles.muted}>The creator has not published this quiz yet.</Text>
        </View>
      ) : (
        <>
          <KeyboardAwareScrollView bottomOffset={12} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
            {view.open ? (
              <Attempt open={view.open} answers={answers} setAnswers={setAnswers} secondsLeft={secondsLeft} />
            ) : (
              <>
                {view.result ? <Result result={view.result} /> : null}
                <View style={styles.cover}>
                  {view.description ? <Text style={styles.coverText}>{view.description}</Text> : null}
                  <Text style={styles.fact}>{view.count} questions · {view.total} marks</Text>
                  <Text style={styles.fact}>Pass mark: {view.passPercent}%{view.enforcePass ? " (you must pass to complete the lesson)" : ""}</Text>
                  {view.timeLimitMin ? <Text style={styles.fact}>Time limit: {view.timeLimitMin} minutes</Text> : null}
                  {view.allowRetake ? <Text style={styles.fact}>You can try again.</Text> : null}
                </View>
              </>
            )}
          </KeyboardAwareScrollView>
          <View style={styles.footer}>
            {view.open ? (
              <Button title="Hand in" loadingTitle="Handing in…" onPress={confirmSubmit} loading={busy} />
            ) : view.canStart ? (
              <Button title={view.result ? "Try again" : "Start quiz"} loadingTitle="Starting…" onPress={start} loading={busy} />
            ) : (
              <Button title="Back to lesson" variant="soft" onPress={() => router.back()} />
            )}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 6 },
  heading: { fontSize: 20, fontWeight: "600", color: colors.text },
  muted: { fontSize: 15, color: colors.muted, textAlign: "center" },
  cover: { margin: 12, padding: 16, backgroundColor: colors.card, borderRadius: 8, boxShadow: colors.cardShadow, gap: 6 },
  coverText: { fontSize: 15, color: colors.text, lineHeight: 22, marginBottom: 6 },
  fact: { fontSize: 14, color: colors.muted },
  timer: { backgroundColor: colors.brand50, paddingVertical: 8, alignItems: "center" },
  timerText: { fontSize: 15, fontWeight: "700", color: colors.brand700 },
  question: { backgroundColor: colors.card, marginTop: 12, padding: 16, paddingHorizontal: 12, gap: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  qMeta: { fontSize: 12, color: colors.muted },
  qText: { fontSize: 16, color: colors.text, lineHeight: 23, fontWeight: "500" },
  qImage: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.surface },
  choice: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderRadius: 8, padding: 12 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  mark: { color: colors.onBrand, fontSize: 14, fontWeight: "700", lineHeight: 17 },
  choiceText: { fontSize: 15, color: colors.text, lineHeight: 21 },
  choiceImage: { width: "100%", height: 120 },
  textarea: { minHeight: 120, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 12, fontSize: 15, color: colors.text, backgroundColor: colors.surface },
  answerBox: { fontSize: 15, color: colors.text, backgroundColor: colors.surface, borderRadius: 8, padding: 12 },
  summary: { margin: 12, padding: 20, backgroundColor: colors.card, borderRadius: 8, boxShadow: colors.cardShadow, alignItems: "center", gap: 4 },
  status: { fontSize: 22, fontWeight: "700" },
  score: { fontSize: 32, fontWeight: "700", color: colors.text },
  feedback: { fontSize: 15, color: colors.text, marginTop: 8, textAlign: "center", lineHeight: 22 },
  footer: { padding: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
}));
