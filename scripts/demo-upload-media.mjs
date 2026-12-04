// Uploads the demo school's sample media once, so every demo reset can reuse it:
//   node --env-file=.env.local scripts/demo-upload-media.mjs <folder>
// Videos (.mp4 .mov .webm) go to Bunny Stream. Every other file goes to R2 under demo-samples/<file name>:
// images to BOTH buckets (the public one for school, course and offer pictures, the private one so they also work
// as lesson images; recorded as bucket "both"), everything else to the private one. A file's name without its
// extension is the name the demo uses for it. The result is merged into src/lib/demo/sample-media.json. Run it again
// with new files and it skips the names that are already there, so to re-upload an image that was recorded as
// "public" (by an older version of this script) as "both", remove its entry from sample-media.json first.
// Commit sample-media.json afterwards.
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { DEMO_MEDIA_PREFIX } from "../src/lib/demo/constants.js";

const MEDIA_JSON = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "lib", "demo", "sample-media.json");
const BUNNY_API = "https://video.bunnycdn.com";
const VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".webm"]);
const MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".zip": "application/zip",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: node --env-file=.env.local scripts/demo-upload-media.mjs <folder>");
  process.exit(1);
}

const env = (name) => process.env[name];
const missing = (names) => names.filter((n) => !env(n));

const entries = (await readdir(folder, { withFileTypes: true })).filter((e) => e.isFile() && !e.name.startsWith("."));
const isVideo = (file) => VIDEO_EXTENSIONS.has(path.extname(file).toLowerCase());
const isImage = (file) => (MIME[path.extname(file).toLowerCase()] ?? "").startsWith("image/");

const needsBunny = entries.some((e) => isVideo(e.name));
const needsR2 = entries.some((e) => !isVideo(e.name));
const lacking = [
  ...(needsBunny ? missing(["BUNNY_STREAM_LIBRARY_ID", "BUNNY_STREAM_API_KEY"]) : []),
  ...(needsR2 ? missing(["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_PRIVATE_BUCKET"]) : []),
  ...(needsR2 && entries.some((e) => isImage(e.name)) ? missing(["R2_PUBLIC_BUCKET"]) : []),
];
if (lacking.length) {
  console.error(`These are not set in .env.local: ${lacking.join(", ")}`);
  process.exit(1);
}

const media = JSON.parse(await readFile(MEDIA_JSON, "utf8"));
media.videos ??= {};
media.files ??= {};
const save = () => writeFile(MEDIA_JSON, `${JSON.stringify(media, null, 2)}\n`);

const bunny = async (route, { method = "GET", body, headers = {} } = {}) => {
  const res = await fetch(`${BUNNY_API}/library/${env("BUNNY_STREAM_LIBRARY_ID")}${route}`, {
    method,
    headers: { AccessKey: env("BUNNY_STREAM_API_KEY"), accept: "application/json", ...headers },
    body,
  });
  if (!res.ok) throw new Error(`Bunny ${method} ${route} failed with ${res.status}`);
  return res.json().catch(() => null);
};

// Bunny's numbers: 4 finished, 5 error, 6 upload failed. The length is only known once it has finished.
async function waitForLength(videoId) {
  for (let i = 0; i < 90; i++) {
    const video = await bunny(`/videos/${encodeURIComponent(videoId)}`);
    if (video.status === 5 || video.status === 6) throw new Error(`Bunny could not process the video (status ${video.status})`);
    if (video.status === 4) return Math.round(video.length);
    await new Promise((resolve) => setTimeout(resolve, 10_000));
  }
  return null;
}

let r2;
const s3 = () =>
  (r2 ??= new S3Client({
    region: "auto",
    endpoint: `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env("R2_ACCESS_KEY_ID"), secretAccessKey: env("R2_SECRET_ACCESS_KEY") },
  }));

const summary = { uploaded: [], skipped: [], failed: [] };

for (const { name: fileName } of entries.sort((a, b) => a.name.localeCompare(b.name))) {
  const ext = path.extname(fileName);
  const name = path.basename(fileName, ext);
  const kind = isVideo(fileName) ? "videos" : "files";
  if (media[kind][name]) {
    summary.skipped.push(`${kind === "videos" ? "video" : "file"} ${name}`);
    continue;
  }
  try {
    const bytes = await readFile(path.join(folder, fileName));
    if (kind === "videos") {
      // Make the video on Bunny, then send it the bytes.
      const created = await bunny("/videos", {
        method: "POST",
        body: JSON.stringify({ title: name.slice(0, 200) }),
        headers: { "content-type": "application/json" },
      });
      await bunny(`/videos/${encodeURIComponent(created.guid)}`, { method: "PUT", body: bytes, headers: { "content-type": "application/octet-stream" } });
      console.log(`Uploaded ${fileName} to Bunny, waiting for it to be processed...`);
      const durationSec = await waitForLength(created.guid);
      if (durationSec === null) console.warn(`  ${name} is still processing; its durationSec is saved as 0. Fix it in sample-media.json once it is ready.`);
      media.videos[name] = { id: created.guid, durationSec: durationSec ?? 0 };
    } else {
      const mime = MIME[ext.toLowerCase()] ?? "application/octet-stream";
      const bucket = isImage(fileName) ? "both" : "private";
      const targets = bucket === "both" ? ["public", "private"] : ["private"];
      for (const target of targets) {
        await s3().send(
          new PutObjectCommand({
            Bucket: target === "public" ? env("R2_PUBLIC_BUCKET") : env("R2_PRIVATE_BUCKET"),
            Key: `${DEMO_MEDIA_PREFIX}${fileName}`,
            Body: bytes,
            ContentType: mime,
            ...(target === "public" ? { CacheControl: "public, max-age=31536000, immutable" } : {}),
          })
        );
      }
      media.files[name] = { key: `${DEMO_MEDIA_PREFIX}${fileName}`, name: fileName, size: bytes.length, mime, bucket };
    }
    await save(); // after each one, so a failure later does not lose what already went up
    summary.uploaded.push(`${kind === "videos" ? "video" : "file"} ${name}`);
  } catch (error) {
    summary.failed.push(`${fileName}: ${error.message}`);
  }
}

console.log(`\nUploaded ${summary.uploaded.length}, skipped ${summary.skipped.length} (already in sample-media.json), failed ${summary.failed.length}.`);
for (const line of summary.uploaded) console.log(`  + ${line}`);
for (const line of summary.skipped) console.log(`  = ${line}`);
for (const line of summary.failed) console.log(`  ! ${line}`);
process.exit(summary.failed.length ? 1 : 0);
