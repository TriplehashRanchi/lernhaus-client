// Which colour a "done" notification has, worked out from its words, so every message is coloured the
// same way wherever it comes from (see .cn-toast in globals.css):
//   success  green   something was added, saved or finished
//   info     blue    something was copied or sent
//   warning  amber   something was paused or switched off
//   danger   red     something was deleted or removed
// The first rule that fits wins; anything else is a success.
const RULES = [
  { words: /\b(deleted|removed)\b/, tone: "danger" },
  { words: /\b(archived|paused|turned off|hidden|moved to drafts|unpinned)\b/, tone: "warning" },
  { words: /\b(copied|sent|requested)\b/, tone: "info" },
];

export function toastTone(message) {
  const text = String(message ?? "").toLowerCase();
  return RULES.find((r) => r.words.test(text))?.tone ?? "success";
}
