import { decrypt } from "@/lib/crypto";

// The full PAN and account number, for the admin who sends the money. Only admin pages call this;
// creators and everyone else only ever see the last four digits.
export function revealPayoutAccount(account) {
  if (!account) return null;
  const safe = (v) => {
    try {
      return v ? decrypt(v) : null;
    } catch {
      return null;
    }
  };
  return {
    legalName: account.legalName,
    pan: safe(account.panEnc),
    accountNumber: safe(account.accountEnc),
    ifsc: account.ifsc,
    upiId: account.upiId,
  };
}
