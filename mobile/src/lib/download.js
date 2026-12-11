import { Platform, Share } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";

// Saves a lesson's file on the phone under its own name, like the website's download button.
//   Android: into a folder the student picks once (for example Downloads); the app remembers it.
//   iPhone: the share sheet opens with the file, where "Save to Files" keeps it.
// Returns { ok: true, where } or { ok: false, error } (cancelled: { ok: false } without error).

const FOLDER_KEY = "ap.downloadFolder";
const { StorageAccessFramework: SAF } = FileSystem;

const safeName = (name) =>
  String(name || "file")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .slice(0, 120);

async function folder(ask) {
  if (!ask) {
    const saved = await AsyncStorage.getItem(FOLDER_KEY).catch(() => null);
    if (saved) return saved;
  }
  const res = await SAF.requestDirectoryPermissionsAsync(
    SAF.getUriForDirectoryInRoot("Download"),
  );
  if (!res.granted) return null;
  await AsyncStorage.setItem(FOLDER_KEY, res.directoryUri).catch(() => {});
  return res.directoryUri;
}

async function saveAndroid(local, name, mime) {
  const data = await FileSystem.readAsStringAsync(local, {
    encoding: FileSystem.EncodingType.Base64,
  });
  // Android adds the extension that fits the type, so the name goes without it when the type is known.
  const known = mime && mime !== "application/octet-stream";
  const bare = known ? name.replace(/\.[A-Za-z0-9]{1,5}$/, "") : name;
  for (const ask of [false, true]) {
    const dir = await folder(ask);
    if (!dir) return { ok: false };
    try {
      const target = await SAF.createFileAsync(
        dir,
        bare,
        known ? mime : "application/octet-stream",
      );
      await FileSystem.writeAsStringAsync(target, data, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return { ok: true, where: "the folder you chose" };
    } catch {
      // The folder was moved or its permission taken back: ask for it once more.
      await AsyncStorage.removeItem(FOLDER_KEY).catch(() => {});
    }
  }
  return { ok: false, error: "Could not save the file. Please try again." };
}

export async function downloadFile({ url, name, mime }) {
  if (!url)
    return { ok: false, error: "This file is not available right now." };
  const fileName = safeName(name);
  const local = `${FileSystem.cacheDirectory}${Date.now()}-${fileName}`;
  try {
    const res = await FileSystem.downloadAsync(url, local);
    if (res.status !== 200)
      return { ok: false, error: "The download failed. Please try again." };
  } catch {
    return {
      ok: false,
      error:
        "The download failed. Check your internet connection and try again.",
    };
  }
  try {
    if (Platform.OS === "android")
      return await saveAndroid(local, fileName, mime);
    await Share.share({ url: local });
    return { ok: true };
  } finally {
    FileSystem.deleteAsync(local, { idempotent: true }).catch(() => {});
  }
}

// Downloads a lesson's file into the app's own storage (kept while the app is open) and returns its local address,
// for showing it inside the app (a PDF). The same file is reused.
const cached = new Map();
export async function localCopy(url, name) {
  if (cached.has(url)) return cached.get(url);
  const local = `${FileSystem.cacheDirectory}view-${Date.now()}-${safeName(name)}`;
  const res = await FileSystem.downloadAsync(url, local);
  if (res.status !== 200) throw new Error(`status ${res.status}`);
  cached.set(url, local);
  return local;
}
