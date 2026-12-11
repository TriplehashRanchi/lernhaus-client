import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, TextInput } from "@/components/Text";
import { TopBar } from "@/components/TopBar";
import { useModeration } from "@/components/community/ReportSheet";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { createStyles, useColors } from "@/theme";

const MAX_PHOTO = 2 * 1024 * 1024;

const initials = (name) =>
  (name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

// The phone as typed in the box: the 10 digits, without +91.
const localPhone = (phone) => (phone ? String(phone).replace(/^\+91/, "") : "");

function Field({ label, error, hint, children }) {
  const styles = useStyles();
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

// Edit profile: the photo (choose a new one, or remove it), full name and mobile number. The e-mail is shown but
// cannot change, as it is what the student signs in with.
export default function EditProfile() {
  const colors = useColors();
  const styles = useStyles();
  const router = useRouter();
  const { user, updateUser } = useAuth();
  const sheets = useModeration();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(localPhone(user?.phone));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const changed = name.trim() !== (user?.name ?? "").trim() || phone.trim() !== localPhone(user?.phone);

  async function pickPhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true });
    if (res.canceled || !res.assets?.[0]?.base64) return;
    const a = res.assets[0];
    if (a.base64.length * 0.75 > MAX_PHOTO) return setMessage("That photo is too big. Choose one under 2 MB.");
    setMessage("");
    setPhotoBusy(true);
    const saved = await api.setAvatar(a.base64);
    setPhotoBusy(false);
    if (!saved.ok) return setMessage(saved.data?.error ?? "Could not upload the photo. Please try again.");
    updateUser(saved.data.user);
  }

  function photoOptions() {
    if (!user?.avatarUrl) return pickPhoto();
    sheets.menu({
      title: "Profile photo",
      options: [
        { label: "Choose a new photo", icon: "image-outline", onPress: pickPhoto },
        {
          label: "Remove photo",
          icon: "trash-outline",
          danger: true,
          onPress: async () => {
            setPhotoBusy(true);
            const res = await api.removeAvatar();
            setPhotoBusy(false);
            if (res.ok) updateUser(res.data.user);
            else setMessage(res.data?.error ?? "Could not remove the photo. Please try again.");
          },
        },
      ],
    });
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    setErrors({});
    setMessage("");
    const res = await api.updateProfile({ name, phone });
    setSaving(false);
    if (!res.ok) {
      setErrors(res.data?.fieldErrors ?? {});
      if (!res.data?.fieldErrors) setMessage(res.data?.error ?? "Could not save. Please try again.");
      return;
    }
    updateUser(res.data.user);
    router.back();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }} edges={["top", "bottom"]}>
      <TopBar title="Edit profile" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 12, gap: 18 }} keyboardShouldPersistTaps="handled">
          <View style={styles.photoBox}>
            <Pressable onPress={photoOptions} disabled={photoBusy} style={photoBusy && { opacity: 0.5 }} accessibilityRole="button" accessibilityLabel="Change profile photo">
              {user?.avatarUrl ? (
                <Image source={{ uri: user.avatarUrl }} style={styles.avatar} contentFit="cover" transition={150} />
              ) : (
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials(name || user?.email)}</Text>
                </View>
              )}
              <View style={styles.camera}><Ionicons name="camera" size={16} color={colors.onBrand} /></View>
            </Pressable>
            <Pressable onPress={photoOptions} disabled={photoBusy} hitSlop={8}>
              <Text style={styles.photoLink}>{photoBusy ? "Uploading…" : user?.avatarUrl ? "Change photo" : "Add a photo"}</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Field label="Full name" error={errors.name}>
              <TextInput value={name} onChangeText={setName} placeholder="Your full name" placeholderTextColor={colors.faint} maxLength={80} autoCapitalize="words" style={[styles.input, errors.name && styles.inputBad]} />
            </Field>
            <Field label="Mobile number" error={errors.phone} hint="Optional. An Indian mobile number.">
              <View style={[styles.phoneRow, errors.phone && styles.inputBad]}>
                <Text style={styles.prefix}>+91</Text>
                <TextInput value={phone} onChangeText={(v) => setPhone(v.replace(/[^\d]/g, "").slice(0, 10))} placeholder="10-digit number" placeholderTextColor={colors.faint} keyboardType="phone-pad" style={styles.phoneInput} />
              </View>
            </Field>
            <Field label="Email" hint="You sign in with this email, so it can't be changed.">
              <View style={[styles.input, styles.locked]}>
                <Text style={styles.lockedText} numberOfLines={1}>
                  {user?.email}
                </Text>
                <Ionicons name="lock-closed-outline" size={16} color={colors.faint} />
              </View>
            </Field>
          </View>

          {message ? <Text style={[styles.error, { textAlign: "center" }]}>{message}</Text> : null}
        </ScrollView>
        <View style={styles.bar}>
          <Pressable onPress={save} disabled={!changed || saving} style={[styles.save, (!changed || saving) && { opacity: 0.45 }]} accessibilityRole="button" accessibilityLabel="Save changes">
            <Text style={styles.saveText}>{saving ? "Saving…" : "Save changes"}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      {sheets.sheets}
    </SafeAreaView>
  );
}

const useStyles = createStyles((colors) => ({
  photoBox: { alignItems: "center", gap: 10, paddingTop: 6 },
  avatar: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.brand100, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 34, fontWeight: "700", color: colors.brand700 },
  camera: { position: "absolute", right: 0, bottom: 0, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.brand600, borderWidth: 3, borderColor: colors.surface, alignItems: "center", justifyContent: "center" },
  photoLink: { fontSize: 14.5, fontWeight: "600", color: colors.brand600 },
  card: { backgroundColor: colors.card, borderRadius: 8, padding: 16, gap: 16, boxShadow: colors.cardShadow },
  label: { fontSize: 13.5, fontWeight: "600", color: colors.textSoft },
  input: { height: 48, borderRadius: 8, borderWidth: 1.5, borderColor: colors.border, paddingHorizontal: 14, fontSize: 16, color: colors.text, backgroundColor: colors.card },
  inputBad: { borderColor: colors.danger },
  phoneRow: { flexDirection: "row", alignItems: "center", height: 48, borderRadius: 8, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.card },
  prefix: { paddingLeft: 14, paddingRight: 10, fontSize: 16, color: colors.textMuted, borderRightWidth: 1, borderRightColor: colors.border },
  phoneInput: { flex: 1, height: 46, paddingHorizontal: 12, fontSize: 16, color: colors.text },
  locked: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.fillSoft },
  lockedText: { flex: 1, fontSize: 16, color: colors.subtle },
  hint: { fontSize: 12.5, color: colors.subtle },
  error: { fontSize: 13, color: colors.danger },
  bar: { padding: 12, paddingTop: 10, backgroundColor: colors.surface },
  save: { height: 50, borderRadius: 25, backgroundColor: colors.brand600, alignItems: "center", justifyContent: "center" },
  saveText: { fontSize: 16, fontWeight: "600", color: colors.onBrand },
}));
