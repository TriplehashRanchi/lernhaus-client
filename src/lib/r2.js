import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { withoutProtectedKeys } from "@/lib/demo/media.js";

// File storage on Cloudflare R2 (S3-compatible). Two buckets:
//   private (R2_PRIVATE_BUCKET): lesson audio, images and PDFs. Only reachable through links
//                                that expire, made after the enrollment check.
//   public  (R2_PUBLIC_BUCKET):  covers, profile photos and images in lesson text, served from
//                                R2_PUBLIC_URL.
// The keys stay on the server. Browsers upload with a one-object, short-lived signed URL.

let client;
function s3() {
  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
      },
    });
  }
  return client;
}

export const privateBucket = () => process.env.R2_PRIVATE_BUCKET;
export const publicBucket = () => process.env.R2_PUBLIC_BUCKET;

// Where public files are served from, without a trailing slash.
export function publicBase() {
  return String(process.env.R2_PUBLIC_URL ?? "").replace(/\/+$/, "");
}
export const publicUrl = (key) => `${publicBase()}/${key}`;

// A URL the browser can PUT exactly one file to, for a few minutes. The browser must send the
// same Content-Type that was signed here.
export function signedUploadUrl(key, contentType, seconds = 10 * 60) {
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: privateBucket(), Key: key, ContentType: contentType }), {
    expiresIn: seconds,
  });
}

// A link to read a private file that stops working after `seconds`. With `filename` the browser is told
// to save the file under that name instead of opening it.
export function signedDownloadUrl(key, seconds = 60 * 60, filename) {
  const disposition = filename ? `attachment; filename*=UTF-8''${encodeURIComponent(filename)}` : undefined;
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: privateBucket(), Key: key, ResponseContentDisposition: disposition }), { expiresIn: seconds });
}

// What actually landed in the private bucket: { size, mime }, or null if nothing is there.
export async function headPrivate(key) {
  try {
    const head = await s3().send(new HeadObjectCommand({ Bucket: privateBucket(), Key: key }));
    return { size: Number(head.ContentLength), mime: String(head.ContentType ?? "") };
  } catch (error) {
    if (error?.$metadata?.httpStatusCode === 404 || error?.name === "NotFound") return null;
    throw error;
  }
}

export async function putPublic(key, body, contentType) {
  await s3().send(
    new PutObjectCommand({
      Bucket: publicBucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
  return publicUrl(key);
}

export async function putPrivate(key, body, contentType) {
  await s3().send(new PutObjectCommand({ Bucket: privateBucket(), Key: key, Body: body, ContentType: contentType }));
}

// Best effort: a cleanup failure is logged and never blocks what the person was doing. The demo
// school's shared sample files are never deleted.
export async function deletePrivate(keys) {
  const list = withoutProtectedKeys(keys);
  if (!list.length) return;
  try {
    await s3().send(new DeleteObjectsCommand({ Bucket: privateBucket(), Delete: { Objects: list.map((Key) => ({ Key })) } }));
  } catch (error) {
    console.error("Could not delete files on R2", error.message);
  }
}

// Removes files from the public bucket, given the addresses they were served from. Addresses that do
// not belong to this bucket are ignored. Best effort, like deletePrivate.
export async function deletePublicUrls(urls) {
  const base = `${publicBase()}/`;
  const keys = withoutProtectedKeys(urls.filter((u) => typeof u === "string" && u.startsWith(base)).map((u) => u.slice(base.length)));
  if (!keys.length) return;
  try {
    await s3().send(new DeleteObjectsCommand({ Bucket: publicBucket(), Delete: { Objects: keys.map((Key) => ({ Key })) } }));
  } catch (error) {
    console.error("Could not delete public files on R2", error.message);
  }
}
