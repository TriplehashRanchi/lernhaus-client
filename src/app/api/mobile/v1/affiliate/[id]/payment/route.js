import { savePaymentDetails } from "@/lib/affiliates";
import { fail, json, limited, mobileUser, readJson } from "@/lib/mobile-api";

// PUT { accountName, accountNumber, accountNumberConfirm, ifsc, upiId, removeBank }: where this affiliate wants to be
// paid by one coach (a blank account number keeps the saved one). Only their own record can change. Returns { ok },
// or 400 with { error, fieldErrors }.
export async function PUT(request, { params }) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const slow = await limited(request, "affiliate-pay", { max: 20, windowSeconds: 60 * 60, by: who.user.id });
  if (slow) return slow;
  const { id } = await params;
  const body = await readJson(request);
  const res = await savePaymentDetails(who.user.id, String(id ?? ""), {
    accountName: body.accountName,
    accountNumber: body.accountNumber,
    accountNumberConfirm: body.accountNumberConfirm,
    ifsc: body.ifsc,
    upiId: body.upiId,
    removeBank: body.removeBank === true,
  });
  if (!res.ok) return fail(res.error, res.fieldErrors ? 400 : 404, { code: "invalid", ...(res.fieldErrors ? { fieldErrors: res.fieldErrors } : {}) });
  return json({ ok: true });
}
