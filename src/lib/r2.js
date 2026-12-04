import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { withoutProtectedKeys } from "@/lib/demo/media";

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
  try {
    await deleteInChunks(privateBucket(), list);
  } catch (error) {
    console.error("Could not delete files on R2", error.message);
  }
}

// Removes files from the public bucket, given the addresses they were served from. Addresses that do
// not belong to this bucket are ignored. Best effort, like deletePrivate.
export async function deletePublicUrls(urls) {
  const base = `${publicBase()}/`;
  const keys = withoutProtectedKeys(urls.filter((u) => typeof u === "string" && u.startsWith(base)).map((u) => u.slice(base.length)));
  try {
    await deleteInChunks(publicBucket(), keys);
  } catch (error) {
    console.error("Could not delete public files on R2", error.message);
  }
}

// One DeleteObjects request removes at most 1000 objects.
async function deleteInChunks(bucket, keys) {
  for (let i = 0; i < keys.length; i += 1000) {
    const chunk = keys.slice(i, i + 1000);
    await s3().send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: chunk.map((Key) => ({ Key })) } }));
  }
}

// Every object under `prefix` in the "private" or "public" bucket: [{ key, modified }]. Throws if R2 cannot be reached.
export async function listObjects(bucket, prefix) {
  if (typeof prefix !== "string" || !prefix.endsWith("/") || prefix === "/") throw new Error("listObjects needs a folder, such as \"<id>/\"");
  const Bucket = bucket === "public" ? publicBucket() : privateBucket();
  const found = [];
  let ContinuationToken;
  do {
    const page = await s3().send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken }));
    for (const o of page.Contents ?? []) found.push({ key: o.Key, modified: o.LastModified ? new Date(o.LastModified) : null });
    ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (ContinuationToken);
  return found;
}
