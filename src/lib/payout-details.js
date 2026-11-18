import { z } from "zod";
import { maskAccount } from "@/lib/mask";

// Validation for where a creator wants to be paid. The PAN and the bank account number are
// encrypted before they are stored, and only the last four digits are ever shown again.

export const panSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "Enter a valid PAN, like ABCDE1234F");

export const accountNumberSchema = z.string().trim().regex(/^\d{9,18}$/, "Enter the account number using digits only (9 to 18 digits)");

export const ifscSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid IFSC code, like HDFC0001234");

export const upiSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,64}$/, "Enter a valid UPI ID, like name@bank");

export const legalNameSchema = z.string().trim().min(2, "Enter the name on your bank account").max(80, "Use 80 characters or fewer");

// A short, safe description of where the money goes, kept on each payout request.
export function destinationLabel({ accountLast4, ifsc, upiId }) {
  if (accountLast4 && ifsc) return `Bank account ${maskAccount(accountLast4)} · IFSC ${ifsc}`;
  if (upiId) return `UPI ${upiId}`;
  return "Payout details missing";
}

export const accountStatusLabel = { PENDING: "Waiting for verification", VERIFIED: "Verified", REJECTED: "Needs changes" };
