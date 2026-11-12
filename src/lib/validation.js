import { z } from "zod";

// Indian mobile numbers: optional +91 / 91 / 0 prefix, then 10 digits starting 6-9.
// Normalised to +91XXXXXXXXXX.
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(?:\+?91|0)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"))
  .transform((v) => `+91${v.slice(-10)}`);

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Enter your full name")
  .max(80, "Name is too long");

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));

// Supabase hashes with bcrypt, which only uses the first 72 bytes.
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use 72 characters or fewer");

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd",
  "qwerty", "qwerty123", "qwertyuiop", "qwerty12", "asdfghjkl", "zxcvbnm",
  "123456789", "1234567890", "12345678", "123123123", "111111111", "000000000",
  "iloveyou", "iloveyou1", "welcome", "welcome1", "welcome123", "admin123",
  "letmein", "letmein1", "monkey123", "dragon123", "football", "football1",
  "baseball", "superman", "batman123", "sunshine", "princess", "trustno1",
  "abc12345", "abcd1234", "abc123456", "a1b2c3d4", "1q2w3e4r", "1qaz2wsx",
  "q1w2e3r4", "qazwsxedc", "changeme", "default123", "test1234", "testing123",
  "india123", "india@123", "indian123", "bharat123", "krishna123", "ganesh123",
  "shiv1234", "sai12345", "jaishreeram", "radhekrishna", "om123456", "ram12345",
  "mumbai123", "delhi123", "bangalore", "hyderabad", "chennai123", "kolkata123",
  "cricket123", "sachin10", "dhoni007", "virat18", "sharma123", "kumar123",
  "singh123", "gupta123", "patel123", "khan1234", "mobile123", "phone123",
  "secret123", "master123", "login123", "user1234", "course123", "creator123",
  "student123", "teacher123", "hello123", "hello1234", "hellohello", "goodluck",
  "pass1234", "pass@123", "pass@1234", "abcdefgh", "abcdefghi", "aaaaaaaa",
]);

// True for runs like 12345678, 87654321, abcdefgh (each char +1 or -1 from the last).
function isSequence(s) {
  if (s.length < 4) return false;
  let step = null;
  for (let i = 1; i < s.length; i++) {
    const d = s.charCodeAt(i) - s.charCodeAt(i - 1);
    if (d !== 1 && d !== -1) return false;
    if (step === null) step = d;
    else if (d !== step) return false;
  }
  return true;
}

// Words of 4+ letters/digits taken from the person's name and email.
function personalWords({ email = "", name = "" }) {
  const local = email.split("@")[0] ?? "";
  return [...local.split(/[^a-z0-9]+/i), ...name.split(/\s+/)]
    .map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ""))
    .filter((w) => w.length >= 4);
}

/**
 * Checks password strength.
 * Returns { ok, message, score } where score is 0 (weak) to 3 (strong).
 * `message` explains the first problem found, or is "" when ok.
 */
export function checkPassword(password, context = {}) {
  const fail = (message) => ({ ok: false, message, score: 0 });

  if (password.length < 8) return fail("Use at least 8 characters.");
  if (password.length > 72) return fail("Use 72 characters or fewer.");
  if (!/[a-z]/i.test(password)) return fail("Add at least one letter.");
  if (!/\d/.test(password)) return fail("Add at least one number.");

  const lower = password.toLowerCase();
  if (/^(.)\1+$/.test(password)) {
    return fail("Don't use one repeated character. Try a mix of letters and numbers.");
  }
  if (isSequence(lower)) {
    return fail("Don't use a simple sequence like 12345678 or abcdefgh.");
  }
  if (COMMON_PASSWORDS.has(lower)) {
    return fail("That password is too common. Try something less predictable.");
  }
  if (personalWords(context).some((w) => lower.includes(w))) {
    return fail("Don't include your name or email in your password.");
  }

  let score = 1;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[^a-z0-9]/i.test(password)) score++;
  else if (password.length >= 16) score++;
  return { ok: true, message: "", score: Math.min(score, 3) };
}
