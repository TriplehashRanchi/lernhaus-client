import { describe, expect, it } from "vitest";
import { lessonTextHtml } from "@/lib/demo/seed-tools";
import { sanitizeRichText } from "@/lib/rich-text";

describe("lesson text in content.js", () => {
  it("keeps plain paragraphs and line breaks", () => {
    expect(lessonTextHtml("One.\nStill one.\n\nTwo.")).toBe("<p>One.<br />Still one.</p><p>Two.</p>");
  });

  it("turns headings, lists, bold and italics into the editor's formatting", () => {
    const text = [
      "## Why it matters",
      "Light is **everything**.",
      "",
      "### Try this",
      "",
      "- a *window*",
      "- a lamp",
      "",
      "1. Look",
      "2. Shoot",
    ].join("\n");
    expect(lessonTextHtml(text)).toBe(
      "<h2>Why it matters</h2><p>Light is <strong>everything</strong>.</p>" +
        "<h3>Try this</h3><ul><li>a <em>window</em></li><li>a lamp</li></ul><ol><li>Look</li><li>Shoot</li></ol>"
    );
  });

  it("escapes anything that looks like HTML", () => {
    expect(lessonTextHtml("<script>x</script> & 1 < 2")).toBe("<p>&lt;script&gt;x&lt;/script&gt; &amp; 1 &lt; 2</p>");
  });

  it("only uses tags the lesson viewer keeps", () => {
    const html = lessonTextHtml("## A\n\n### B\n\n- c\n\n1. d\n\n**e** *f*");
    expect(sanitizeRichText(html)).toBe(html);
  });

  it("gives nothing for empty text", () => {
    expect(lessonTextHtml("  \n\n ")).toBeNull();
    expect(lessonTextHtml(undefined)).toBeNull();
  });
});
