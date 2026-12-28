// The school's HashCal connection: its API key (encrypted) and who it belongs to. Nothing about booking pages or
// bookings is kept here. Server only.
import { db } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/crypto";
import { hashcal, HashcalError, hashcalMessage } from "@/lib/hashcal";
import { hasFeature } from "@/lib/site";

const KEY_SHAPE = /^hc_live_[A-Za-z0-9_-]{43}$/;

export const hashcalOn = () => hasFeature("hashcal");

export function getHashcalAccount(creatorId) {
  return db.hashcalAccount.findUnique({ where: { creatorId }, omit: { apiKeyEnc: true } });
}

export async function hashcalKey(creatorId) {
  const row = await db.hashcalAccount.findUnique({ where: { creatorId }, select: { apiKeyEnc: true } });
  return row ? decrypt(row.apiKeyEnc) : null;
}

export async function connectHashcalKey(creatorId, typed) {
  const apiKey = String(typed ?? "").replace(/^[\s"'`]+|[\s"'`]+$/g, "");
  const refuse = (message) => ({ error: message, fieldErrors: { apiKey: message } });
  if (!KEY_SHAPE.test(apiKey)) return refuse("Paste the key that starts with hc_live_");

  let me;
  try {
    me = await hashcal("GET", "/api/v1/integration/me", { key: apiKey });
  } catch (error) {
    if (error instanceof HashcalError && error.status === 401) {
      return refuse("HashCal didn't accept this key. Copy it again from HashCal > Settings > API key.");
    }
    return refuse(hashcalMessage(error));
  }

  const data = { apiKeyEnc: encrypt(apiKey), userId: me.userId, username: me.username, name: me.name, last4: apiKey.slice(-4) };
  await db.hashcalAccount.upsert({ where: { creatorId }, create: { creatorId, ...data }, update: data });
  return { ok: true, account: await getHashcalAccount(creatorId) };
}

export function disconnectHashcalKey(creatorId) {
  return db.hashcalAccount.deleteMany({ where: { creatorId } });
}
