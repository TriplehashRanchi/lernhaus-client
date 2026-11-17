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
