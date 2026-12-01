import { describe, expect, it } from "vitest";
import { DESCRIPTION_MAX, cleanDescription } from "@/lib/lesson-description";

describe("chapter description", () => {
  it("keeps the formatting the editor offers, and emoji", () => {
    const html = "<h2>You will learn</h2><ul><li><strong>Prompts</strong> 🚀</li></ul><ol><li><em>Tools</em></li></ol>";
    expect(cleanDescription(html)).toEqual({ value: html });
  });

  it("removes scripts and pictures, and keeps links safe", () => {
    const { value } = cleanDescription('<p onclick="x()">Hi<script>alert(1)</script><img src="https://evil.example/x.png"><a href="javascript:alert(1)">a</a></p>');
    expect(value).not.toMatch(/script|onclick|img|javascript/);
    expect(cleanDescription('<p><a href="https://example.com">site</a></p>').value).toContain('rel="noopener noreferrer nofollow"');
  });

  it("stores nothing for an empty one", () => {
    for (const empty of ["", "<p></p>", "<p> &nbsp; </p>", undefined]) expect(cleanDescription(empty)).toEqual({ value: null });
  });

  it("has a length limit", () => {
    expect(cleanDescription(`<p>${"a".repeat(DESCRIPTION_MAX)}</p>`).value).toBeTruthy();
    expect(cleanDescription(`<p>${"a".repeat(DESCRIPTION_MAX + 1)}</p>`).error).toBeTruthy();
  });
});
