import { useRef, useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text, TextInput } from "@/components/Text";
import { Avatar } from "@/components/community/Avatar";
import { Sheet } from "@/components/community/Sheet";
import { api } from "@/lib/api";
import { colors } from "@/theme";

// The same reasons as the website (src/lib/moderation-text.js), each with an icon.
const REASONS = [
  { id: "spam", label: "Spam or scam", icon: "megaphone-outline" },
  { id: "harassment", label: "Harassment or bullying", icon: "sad-outline" },
  { id: "hate", label: "Hate speech", icon: "hand-left-outline" },
  { id: "sexual", label: "Nudity or sexual content", icon: "eye-off-outline" },
  { id: "violence", label: "Violence or threats", icon: "warning-outline" },
  { id: "other", label: "Something else", icon: "ellipsis-horizontal-circle-outline" },
];
const WHAT = { POST: "post", COMMENT: "comment", MESSAGE: "message" };
const DETAILS_MAX = 500;
const RED = "#dc2626";

function Button({ title, onPress, kind = "primary", disabled, busy }) {
  const look = kind === "danger" ? styles.danger : kind === "plain" ? styles.plain : styles.primary;
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} style={({ pressed }) => [styles.button, look, (disabled || busy) && { opacity: 0.45 }, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={title}>
      {busy ? <ActivityIndicator color={kind === "plain" ? "#334155" : "#fff"} /> : <Text style={[styles.buttonText, kind === "plain" && { color: "#334155" }]}>{title}</Text>}
    </Pressable>
  );
}

// ---------------------------------------------------------------- the ⋯ menu

// A list of choices for a post, comment or message: icon, label, and red for the ones that hide or remove something.
//   menu: { title, subtitle?, avatar?: { name, url }, options: [{ label, icon, danger?, onPress }] } or null
function OptionsSheet({ menu, onClose }) {
  const [last, setLast] = useState(menu);
  if (menu && menu !== last) setLast(menu);
  const chosen = useRef(null);
  const pick = (o) => {
    chosen.current = o;
    onClose();
  };
  return (
    <Sheet
      open={Boolean(menu)}
      onClose={onClose}
      onClosed={() => {
        const o = chosen.current;
        chosen.current = null;
        o?.onPress?.(); // after the sheet is gone, so the next one never overlaps it
      }}
    >
      {last?.title ? (
        <View style={styles.menuHead}>
          {last.avatar ? <Avatar name={last.avatar.name} url={last.avatar.url} size={40} /> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.menuTitle} numberOfLines={1}>
              {last.title}
            </Text>
            {last.subtitle ? (
              <Text style={styles.menuSub} numberOfLines={1}>
                {last.subtitle}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      <View style={styles.menuCard}>
        {(last?.options ?? []).map((o, i) => (
          <Pressable key={o.label} onPress={() => pick(o)} style={({ pressed }) => [styles.option, i > 0 && styles.optionLine, pressed && { backgroundColor: "#f8fafc" }]} accessibilityRole="button" accessibilityLabel={o.label}>
            <View style={[styles.optionIcon, { backgroundColor: o.danger ? "#fef2f2" : "#f1f5f9" }]}>
              <Ionicons name={o.icon} size={20} color={o.danger ? RED : "#334155"} />
            </View>
            <Text style={[styles.optionText, o.danger && { color: RED }]}>{o.label}</Text>
            <Ionicons name="chevron-forward" size={18} color="#cbd5e1" />
          </Pressable>
        ))}
      </View>
      <Button title="Cancel" kind="plain" onPress={onClose} />
    </Sheet>
  );
}

// ---------------------------------------------------------------- blocking

// "Block Ann?" with what it does, and the red Block button.
//   person: { id, name, avatarUrl, onDone } or null
function BlockSheet({ person, onClose }) {
  const [last, setLast] = useState(person);
  if (person && person !== last) setLast(person);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = last?.name || "this person";
  const first = last?.name?.split(" ")[0] || "They";

  async function block() {
    setBusy(true);
    setError("");
    const res = await api.block(last.id);
    setBusy(false);
    if (!res.ok) return setError(res.data?.error ?? "Could not block. Please try again.");
    onClose();
    last.onDone?.();
  }

  const points = [
    { icon: "eye-off-outline", text: `You won't see ${first === "They" ? "their" : `${first}'s`} comments or messages` },
    { icon: "notifications-off-outline", text: `${first} won't be told you blocked them` },
  ];

  return (
    <Sheet open={Boolean(person)} onClose={onClose} onClosed={() => setError("")} locked={busy}>
      <View style={styles.center}>
        <View>
          <Avatar name={last?.name} url={last?.avatarUrl} size={64} />
          <View style={styles.banBadge}>
            <Ionicons name="ban" size={16} color="#fff" />
          </View>
        </View>
        <Text style={styles.bigTitle}>Block {name}?</Text>
      </View>
      <View style={styles.points}>
        {points.map((p) => (
          <View key={p.icon} style={styles.point}>
            <Ionicons name={p.icon} size={20} color="#475569" />
            <Text style={styles.pointText}>{p.text}</Text>
          </View>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Block" kind="danger" onPress={block} busy={busy} />
      <Button title="Cancel" kind="plain" onPress={onClose} disabled={busy} />
    </Sheet>
  );
}

// ---------------------------------------------------------------- confirming

// "Delete comment?" and the like: an icon, the question, what happens, and the red button. `onConfirm` may be async;
// the sheet waits for it, and shows its error (when it returns { error }) instead of closing.
//   ask: { title, message, icon?, action, onConfirm } or null
function ConfirmSheet({ ask, onClose }) {
  const [last, setLast] = useState(ask);
  if (ask && ask !== last) setLast(ask);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function go() {
    setBusy(true);
    setError("");
    const res = await Promise.resolve(last.onConfirm?.()).catch(() => ({ error: "Something went wrong. Please try again." }));
    setBusy(false);
    if (res?.error) return setError(res.error);
    onClose();
  }

  return (
    <Sheet open={Boolean(ask)} onClose={onClose} onClosed={() => setError("")} locked={busy}>
      <View style={[styles.center, { paddingTop: 4 }]}>
        <View style={[styles.bigIcon, { backgroundColor: "#fef2f2" }]}>
          <Ionicons name={last?.icon ?? "trash-outline"} size={28} color={RED} />
        </View>
        <Text style={styles.bigTitle}>{last?.title}</Text>
        {last?.message ? <Text style={styles.bigSub}>{last.message}</Text> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={{ marginTop: 10 }}>
        <Button title={last?.action ?? "Delete"} kind="danger" onPress={go} busy={busy} />
        <Button title="Cancel" kind="plain" onPress={onClose} disabled={busy} />
      </View>
    </Sheet>
  );
}

// ---------------------------------------------------------------- reporting

// Pick a reason, add a note if you like, Report; then a thank-you in the same sheet.
//   target: { kind: "POST" | "COMMENT" | "MESSAGE", targetId } or null
export function ReportSheet({ target, onClose }) {
  const [last, setLast] = useState(target);
  if (target && target !== last) setLast(target);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const what = WHAT[last?.kind] ?? "item";

  async function send() {
    if (!reason || busy) return;
    Keyboard.dismiss();
    setBusy(true);
    setError("");
    const res = await api.report({ kind: last.kind, targetId: last.targetId, reason, details });
    setBusy(false);
    if (!res.ok) return setError(res.data?.error ?? "Could not send the report. Please try again.");
    setSent(true);
  }

  function reset() {
    setReason("");
    setDetails("");
    setError("");
    setSent(false);
  }

  return (
    <Sheet open={Boolean(target)} onClose={onClose} onClosed={reset} locked={busy}>
      {sent ? (
        <View style={[styles.center, { paddingVertical: 8 }]}>
          <View style={[styles.bigIcon, { backgroundColor: "#dcfce7" }]}>
            <Ionicons name="checkmark" size={34} color="#16a34a" />
          </View>
          <Text style={styles.bigTitle}>Thanks for reporting</Text>
          <Text style={styles.bigSub}>The creator will review this {what}. Only they can see who reported it.</Text>
          <View style={{ alignSelf: "stretch", marginTop: 8 }}>
            <Button title="Done" onPress={onClose} />
          </View>
        </View>
      ) : (
        <>
          <View style={styles.reportHead}>
            <View style={[styles.headIcon, { backgroundColor: "#fef2f2" }]}>
              <Ionicons name="flag" size={20} color={RED} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuTitle}>Report this {what}</Text>
              <Text style={styles.menuSub}>Why are you reporting it?</Text>
            </View>
          </View>
          <View style={{ gap: 6 }}>
            {REASONS.map((r) => {
              const on = reason === r.id;
              return (
                <Pressable key={r.id} onPress={() => setReason(r.id)} style={({ pressed }) => [styles.reason, on && styles.reasonOn, pressed && !on && { backgroundColor: "#f8fafc" }]} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={r.label}>
                  <Ionicons name={r.icon} size={20} color={on ? colors.brand600 : "#475569"} />
                  <Text style={[styles.reasonText, on && { color: colors.brand700, fontWeight: "600" }]}>{r.label}</Text>
                  <View style={[styles.radio, on && { borderColor: colors.brand600 }]}>{on ? <View style={styles.radioDot} /> : null}</View>
                </Pressable>
              );
            })}
          </View>
          {reason ? <TextInput value={details} onChangeText={setDetails} placeholder="Add a note for the creator (optional)" placeholderTextColor="#94a3b8" multiline maxLength={DETAILS_MAX} style={styles.input} /> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title="Send report" kind="danger" onPress={send} disabled={!reason} busy={busy} />
        </>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- using them

// The ⋯ menu, the report, block and confirm sheets for one screen. Render `sheets` once, then:
//   menu({ title, subtitle, avatar, options })   report({ kind, targetId })   block({ id, name, avatarUrl }, onDone)
//   confirm({ title, message, icon, action, onConfirm })
export function useModeration() {
  const [menu, setMenu] = useState(null);
  const [asking, setAsking] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [blocking, setBlocking] = useState(null);
  return {
    menu: setMenu,
    report: setReporting,
    block: (person, onDone) => setBlocking({ ...person, onDone }),
    confirm: setAsking,
    sheets: (
      <>
        <OptionsSheet menu={menu} onClose={() => setMenu(null)} />
        <ReportSheet target={reporting} onClose={() => setReporting(null)} />
        <BlockSheet person={blocking} onClose={() => setBlocking(null)} />
        <ConfirmSheet ask={asking} onClose={() => setAsking(null)} />
      </>
    ),
  };
}

const styles = StyleSheet.create({
  center: { alignItems: "center", gap: 6 },
  menuHead: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4, marginBottom: 12 },
  menuTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  menuSub: { fontSize: 13.5, color: "#64748b", marginTop: 1 },
  menuCard: { borderRadius: 16, backgroundColor: "#fff", borderWidth: 1, borderColor: "#eef2f6", overflow: "hidden", marginBottom: 10 },
  option: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 12 },
  optionLine: { borderTopWidth: 1, borderTopColor: "#f1f5f9" },
  optionIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  optionText: { flex: 1, fontSize: 15.5, fontWeight: "600", color: colors.text },
  button: { height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", marginTop: 8 },
  primary: { backgroundColor: colors.brand600 },
  danger: { backgroundColor: RED },
  plain: { backgroundColor: "#f1f5f9" },
  buttonText: { fontSize: 16, fontWeight: "600", color: "#fff" },
  banBadge: { position: "absolute", right: -4, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: RED, borderWidth: 2, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  bigIcon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  bigTitle: { fontSize: 19, fontWeight: "700", color: colors.text, marginTop: 8, textAlign: "center" },
  bigSub: { fontSize: 14.5, lineHeight: 21, color: "#64748b", textAlign: "center", paddingHorizontal: 12 },
  points: { gap: 14, marginTop: 18, marginBottom: 10, paddingHorizontal: 6 },
  point: { flexDirection: "row", alignItems: "center", gap: 12 },
  pointText: { flex: 1, fontSize: 14.5, lineHeight: 20, color: "#334155" },
  reportHead: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14, paddingHorizontal: 2 },
  headIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  reason: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: "#eef2f6" },
  reasonOn: { borderColor: colors.brand600, backgroundColor: colors.brand50 },
  reasonText: { flex: 1, fontSize: 15, color: colors.text },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: "#cbd5e1", alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand600 },
  input: { marginTop: 10, minHeight: 48, maxHeight: 100, borderRadius: 14, backgroundColor: "#f1f5f9", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 15, color: colors.text },
  error: { marginTop: 10, fontSize: 13.5, color: RED, textAlign: "center" },
});
