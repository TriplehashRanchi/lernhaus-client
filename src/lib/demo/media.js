import samples from "./media.json";
import { DEMO_MEDIA_PREFIX } from "./constants.js";

// The demo school's sample videos (on Bunny) and files (on R2) are uploaded once with
// `scripts/demo-upload-media.mjs` and listed in media.json. Every demo reset points its lessons at
// them, so deleting a sample lesson must never delete the shared file. Import this module as
// "media.js": a bare "media" would be ambiguous with media.json.

const videos = samples.videos ?? {};
const files = samples.files ?? {};

export const sampleVideo = (name) => videos[name] ?? null;
export const sampleFile = (name) => files[name] ?? null;

const videoIds = new Set(Object.values(videos).map((v) => v.id));

export const isProtectedVideo = (id) => Boolean(id) && videoIds.has(id);
export const isProtectedKey = (key) => typeof key === "string" && key.startsWith(DEMO_MEDIA_PREFIX);

// The keys that are safe to delete: empty ones and protected sample files are dropped.
export const withoutProtectedKeys = (keys) => keys.filter((key) => key && !isProtectedKey(key));
