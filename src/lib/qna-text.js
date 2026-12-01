// Limits and small helpers for course Q&A that the browser needs too.
export const QUESTION_TITLE_MAX = 150;
export const QNA_TEXT_MAX = 5000; // visible characters of a question's description or a reply
export const QNA_PAGE = 10;

// "Dec 01, 2026 at 1:36 PM", in Indian time.
export function qnaDate(date) {
  const part = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", month: "short", day: "2-digit", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true })
      .formatToParts(new Date(date))
      .map((p) => [p.type, p.value]),
  );
  return `${part.month} ${part.day}, ${part.year} at ${part.hour}:${part.minute} ${part.dayPeriod}`;
}
