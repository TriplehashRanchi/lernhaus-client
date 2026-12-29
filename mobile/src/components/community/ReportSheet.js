import { useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text, TextInput } from "@/components/Text";
import { Avatar } from "@/components/community/Avatar";
import { Sheet } from "@/components/community/Sheet";
import { api } from "@/lib/api";
import { createStyles, useColors } from "@/theme";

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

// What a button says while it waits on the server (no spinner).
const BUSY = { Block: "Blocking…", Delete: "Deleting…", Remove: "Removing…", "Log out": "Logging out…", "Send report": "Sending…" };
const busyTitle = (title) => BUSY[title] ?? `${title}…`;

function Button({ title, onPress, kind = "primary", disabled, busy }) {
  const colors = useColors();
  const styles = useStyles();
  const look = kind === "danger" ? styles.danger : kind === "plain" ? styles.plain : styles.primary;
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} style={({ pressed }) => [styles.button, look, (disabled || busy) && { opacity: 0.45 }, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={title}>
      <Text style={[styles.buttonText, kind === "plain" && { color: colors.textSoft }]}>{busy ? busyTitle(title) : title}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------- the ⋯ menu

// A list of choices for a post, comment or message: icon, label, and red for the ones that hide or remove something.
//   menu: { title, subtitle?, avatar?: { name, url }, options: [{ label, icon, danger?, onPress }] } or null
function OptionsSheet({ menu, onClose }) {
  const colors = useColors();
  const styles = useStyles();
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
          <Pressable key={o.label} onPress={() => pick(o)} style={({ pressed }) => [styles.option, i > 0 && styles.optionLine, pressed && { backgroundColor: colors.fillSoft }]} accessibilityRole="button" accessibilityLabel={o.label}>
            <View style={[styles.optionIcon, { backgroundColor: o.danger ? colors.dangerBg : colors.fill }]}>
              <Ionicons name={o.icon} size={20} color={o.danger ? colors.danger : colors.textSoft} />
            </View>
            <Text style={[styles.optionText, o.danger && { color: colors.danger }]}>{o.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.line} />
          </Pressable>
        ))}
      </View>
      <Button title="Cancel" kind="plain" onPress={onClose} />
    </Sheet>
  );
}

// ---------------------------------------------------------------- blocking

// "Block Ann?" with what it does, and the red Block button.
//   person: { id, name, avatarUrl, onDone, run?, hides? } or null. `run` blocks another way than on the server (it is
//   used instead of api.block); `hides` says what is hidden ("posts").
function BlockSheet({ person, onClose }) {
  const colors = useColors();
  const styles = useStyles();
  const [last, setLast] = useState(person);
  if (person && person !== last) setLast(person);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = last?.name || "this person";
  const first = last?.name?.split(" ")[0] || "They";

  async function block() {
    setBusy(true);
    setError("");
    const res = last.run ? await last.run() : await api.block(last.id);
    setBusy(false);
    if (!res.ok) return setError(res.data?.error ?? "Could not block. Please try again.");
    onClose();
    last.onDone?.();
  }

  const points = [
    { icon: "eye-off-outline", text: `You won't see ${first === "They" ? "their" : `${first}'s`} ${last?.hides ?? "comments or messages"}` },
    { icon: "notifications-off-outline", text: `${first} won't be told you blocked them` },
  ];

  return (
    <Sheet open={Boolean(person)} onClose={onClose} onClosed={() => setError("")} locked={busy}>
      <View style={styles.center}>
        <View>
          <Avatar name={last?.name} url={last?.avatarUrl} size={64} />
          <View style={styles.banBadge}>
            <Ionicons name="ban" size={16} color={colors.onBrand} />
          </View>
        </View>
        <Text style={styles.bigTitle}>Block {name}?</Text>
      </View>
      <View style={styles.points}>
        {points.map((p) => (
          <View key={p.icon} style={styles.point}>
            <Ionicons name={p.icon} size={20} color={colors.textMuted} />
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
  const colors = useColors();
  const styles = useStyles();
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
        <View style={[styles.bigIcon, { backgroundColor: colors.dangerBg }]}>
          <Ionicons name={last?.icon ?? "trash-outline"} size={28} color={colors.danger} />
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
  const colors = useColors();
  const styles = useStyles();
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
          <View style={[styles.bigIcon, { backgroundColor: colors.successSoft }]}>
            <Ionicons name="checkmark" size={34} color={colors.success} />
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
            <View style={[styles.headIcon, { backgroundColor: colors.dangerBg }]}>
              <Ionicons name="flag" size={20} color={colors.danger} />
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
                <Pressable key={r.id} onPress={() => setReason(r.id)} style={({ pressed }) => [styles.reason, on && styles.reasonOn, pressed && !on && { backgroundColor: colors.fillSoft }]} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={r.label}>
                  <Ionicons name={r.icon} size={20} color={on ? colors.brand600 : colors.textMuted} />
                  <Text style={[styles.reasonText, on && { color: colors.brand700, fontWeight: "600" }]}>{r.label}</Text>
                  <View style={[styles.radio, on && { borderColor: colors.brand600 }]}>{on ? <View style={styles.radioDot} /> : null}</View>
                </Pressable>
              );
            })}
          </View>
          {reason ? <TextInput value={details} onChangeText={setDetails} placeholder="Add a note for the creator (optional)" placeholderTextColor={colors.faint} multiline maxLength={DETAILS_MAX} style={styles.input} /> : null}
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

const useStyles = createStyles((colors) => ({
  center: { alignItems: "center", gap: 6 },
  menuHead: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4, marginBottom: 12 },
  menuTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  menuSub: { fontSize: 13.5, color: colors.subtle, marginTop: 1 },
  menuCard: { borderRadius: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.fill, overflow: "hidden", marginBottom: 10 },
  option: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 12 },
  optionLine: { borderTopWidth: 1, borderTopColor: colors.fill },
  optionIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  optionText: { flex: 1, fontSize: 15.5, fontWeight: "600", color: colors.text },
  button: { height: 50, borderRadius: 8, alignItems: "center", justifyContent: "center", marginTop: 8 },
  primary: { backgroundColor: colors.brand600 },
  danger: { backgroundColor: colors.danger },
  plain: { backgroundColor: colors.fill },
  buttonText: { fontSize: 16, fontWeight: "600", color: colors.onBrand },
  banBadge: { position: "absolute", right: -4, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.card, alignItems: "center", justifyContent: "center" },
  bigIcon: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  bigTitle: { fontSize: 19, fontWeight: "700", color: colors.text, marginTop: 8, textAlign: "center" },
  bigSub: { fontSize: 14.5, lineHeight: 21, color: colors.subtle, textAlign: "center", paddingHorizontal: 12 },
  points: { gap: 14, marginTop: 18, marginBottom: 10, paddingHorizontal: 6 },
  point: { flexDirection: "row", alignItems: "center", gap: 12 },
  pointText: { flex: 1, fontSize: 14.5, lineHeight: 20, color: colors.textSoft },
  reportHead: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14, paddingHorizontal: 2 },
  headIcon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  reason: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: colors.fill },
  reasonOn: { borderColor: colors.brand600, backgroundColor: colors.brand50 },
  reasonText: { flex: 1, fontSize: 15, color: colors.text },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand600 },
  input: { marginTop: 10, minHeight: 48, maxHeight: 100, borderRadius: 8, backgroundColor: colors.fill, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 15, color: colors.text },
  error: { marginTop: 10, fontSize: 13.5, color: colors.danger, textAlign: "center" },
}));
