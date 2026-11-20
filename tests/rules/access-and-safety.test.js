import { describe, expect, it } from "vitest";
import { sectionAccess, parseDripDays, fromIstInput } from "@/lib/drip";
import { splitAmount, availableAtFor, minPayoutPaise } from "@/lib/payments";
import { checkLessonFile, safeFileName } from "@/lib/lesson-files";
import { parseVideoUrl, parseWebUrl } from "@/lib/video";
import { sanitizeRichText } from "@/lib/rich-text";
import { encrypt, decrypt } from "@/lib/crypto";
import { panSchema, ifscSchema, accountNumberSchema } from "@/lib/payout-details";

const DAY = 24 * 60 * 60 * 1000;

describe("money maths", () => {
  it("always adds commission and creator share back up to the price", () => {
    for (const price of [0, 1, 99, 100, 149_900, 99_999, 1_234_567]) {
      const { commissionInr, creatorShareInr } = splitAmount(price);
      expect(commissionInr + creatorShareInr).toBe(price);
      expect(Number.isInteger(commissionInr)).toBe(true);
    }
    expect(splitAmount(149_900)).toEqual({ commissionInr: 7_495, creatorShareInr: 142_405 });
  });

  it("holds earnings for 7 days and has a ₹500 minimum payout", () => {
    const paid = new Date("2026-11-18T10:00:00Z");
    expect(availableAtFor(paid).toISOString()).toBe("2026-11-25T10:00:00.000Z");
    expect(minPayoutPaise()).toBe(50_000);
  });
});

describe("drip: which sections a student can open", () => {
  const enrolledAt = new Date("2026-11-01T00:00:00Z");
  const sections = [
    { dripAfterDays: null, dripAt: null, lessonIds: ["a", "b"] },
    { dripAfterDays: 7, dripAt: new Date("2026-12-01T00:00:00Z"), lessonIds: ["c"] },
  ];

  it("opens a section some days after enrolment", () => {
    const before = sectionAccess({ dripType: "ENROLMENT_DATE", sections, enrolledAt, completed: new Set(), now: new Date(enrolledAt.getTime() + 6 * DAY) });
    const after = sectionAccess({ dripType: "ENROLMENT_DATE", sections, enrolledAt, completed: new Set(), now: new Date(enrolledAt.getTime() + 7 * DAY) });
    expect(before.map((s) => s.unlocked)).toEqual([true, false]);
    expect(after.map((s) => s.unlocked)).toEqual([true, true]);
  });

  it("opens a section on a fixed date", () => {
    const access = sectionAccess({ dripType: "SPECIFIC_DATE", sections, enrolledAt, completed: new Set(), now: new Date("2026-11-30T00:00:00Z") });
    expect(access[1]).toMatchObject({ unlocked: false });
    expect(access[1].unlockAt.toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });

  it("opens the next section only when the previous one is finished", () => {
    const half = sectionAccess({ dripType: "COMPLETION", sections, enrolledAt, completed: new Set(["a"]) });
    const all = sectionAccess({ dripType: "COMPLETION", sections, enrolledAt, completed: new Set(["a", "b"]) });
    expect(half[1]).toMatchObject({ unlocked: false, byCompletion: true });
    expect(all[1]).toMatchObject({ unlocked: true });
  });

  it("checks what creators type", () => {
    expect(parseDripDays("")).toEqual({ value: null });
    expect(parseDripDays("30")).toEqual({ value: 30 });
    expect(parseDripDays("400").error).toBeTruthy();
    expect(parseDripDays("-1").error).toBeTruthy();
    expect(fromIstInput("not a date").error).toBeTruthy();
  });
});

describe("uploads", () => {
  it("accepts only allowed types and sizes", () => {
    expect(checkLessonFile("PDF", { size: 1000, mime: "application/pdf" })).toBeNull();
    expect(checkLessonFile("PDF", { size: 1000, mime: "text/html" })).toMatch(/not allowed/);
    expect(checkLessonFile("PDF", { size: 26 * 1024 * 1024, mime: "application/pdf" })).toMatch(/too large/);
    expect(checkLessonFile("AUDIO", { size: 0, mime: "audio/mpeg" })).toMatch(/empty/);
    expect(checkLessonFile("EXE", { size: 10, mime: "application/x-msdownload" })).toMatch(/Unknown/);
  });

  it("makes file names safe for storage paths", () => {
    expect(safeFileName("../../etc/passwd")).not.toContain("/");
    expect(safeFileName("My Notes (final).pdf")).toBe("My-Notes-final-.pdf");
    expect(safeFileName("")).toBe("file");
  });
});

describe("links and text from creators", () => {
  it("accepts YouTube and Vimeo links only", () => {
    expect(parseVideoUrl("https://youtu.be/dQw4w9WgXcQ")).toEqual({ provider: "YOUTUBE", ref: "dQw4w9WgXcQ" });
    expect(parseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({ provider: "YOUTUBE", ref: "dQw4w9WgXcQ" });
    expect(parseVideoUrl("https://vimeo.com/123456789")).toEqual({ provider: "VIMEO", ref: "123456789" });
    expect(parseVideoUrl("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
  });

  it("never stores a javascript: link", () => {
    expect(parseWebUrl("javascript:alert(1)")).toBeNull();
    expect(parseWebUrl("example.com/page")).toBe("https://example.com/page");
  });

  it("strips scripts and outside images from lesson text", () => {
    const html = sanitizeRichText(
      '<p onclick="x()">Hi<script>alert(1)</script></p><img src="https://evil.example/a.png"><img src="https://files.example.test/u/a.png"><a href="javascript:alert(1)">x</a>',
      { images: true }
    );
    expect(html).not.toMatch(/script|onclick|evil\.example|javascript:/);
    expect(html).toContain('src="https://files.example.test/u/a.png"');
  });
});

describe("bank details", () => {
  it("encrypts and decrypts, and rejects tampering", () => {
    const sealed = encrypt("ABCDE1234F");
    expect(sealed).not.toContain("ABCDE1234F");
    expect(decrypt(sealed)).toBe("ABCDE1234F");
    const [iv, tag, data] = sealed.split(".");
    const flipped = Buffer.from(data, "base64");
    flipped[0] ^= 1;
    expect(() => decrypt([iv, tag, flipped.toString("base64")].join("."))).toThrow();
  });

  it("checks PAN, IFSC and account numbers", () => {
    expect(panSchema.safeParse("ABCDE1234F").success).toBe(true);
    expect(panSchema.safeParse("ABCD1234F").success).toBe(false);
    expect(ifscSchema.safeParse("HDFC0001234").success).toBe(true);
    expect(ifscSchema.safeParse("HDFC1001234").success).toBe(false);
    expect(accountNumberSchema.safeParse("123456789012").success).toBe(true);
    expect(accountNumberSchema.safeParse("12345").success).toBe(false);
  });
});
