import { describe, expect, it } from "vitest";
import { toastTone } from "@/lib/toast-look";

describe("notification colours", () => {
  const cases = {
    danger: ["Section deleted", "Lesson deleted", "Post removed", "File removed", "Points removed"],
    warning: ["Course archived", "Affiliate paused", "Affiliates turned off", "Leaderboard hidden from students", "Course moved to drafts", "Post unpinned"],
    info: ["Link copied", "Invitation sent", "Test email sent", "Payout requested. We will send it to your account soon."],
    success: ["Section added", "Course created", "Video uploaded", "Changes saved", "Post scheduled", "Affiliate resumed", "Marked as paid", "Course restored to drafts", "Done"],
  };
  for (const [tone, messages] of Object.entries(cases)) {
    it(`colours these as ${tone}`, () => {
      for (const message of messages) expect(toastTone(message), message).toBe(tone);
    });
  }

  it("treats an unknown or empty message as a success", () => {
    expect(toastTone(undefined)).toBe("success");
  });
});
