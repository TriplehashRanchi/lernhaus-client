import { isRichEmpty, plainTextLength, sanitizeRichText } from "@/lib/rich-text";

// A chapter's description: shown to students in the Description tab under the lesson. It is separate
// from the body of a text chapter, and has no pictures.
export const DESCRIPTION_MAX = 10_000; // visible characters

// { value } ready to store (null when there is nothing to show), or { error }.
export function cleanDescription(html) {
  const text = sanitizeRichText(html);
  if (plainTextLength(text) > DESCRIPTION_MAX) return { error: `The description can be up to ${DESCRIPTION_MAX.toLocaleString("en-IN")} characters.` };
  return { value: isRichEmpty(text) ? null : text };
}
