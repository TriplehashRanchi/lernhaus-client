import { describe, expect, it } from "vitest";
import { safeCut, splitLinks } from "@/lib/linkify";

const links = (text) => splitLinks(text).filter((p) => p.href);

describe("finding web addresses in text", () => {
  it("makes http, https and www addresses into links", () => {
    expect(links("see https://myschool.com/aquascaping now").map((l) => l.href)).toEqual(["https://myschool.com/aquascaping"]);
    expect(links("or http://example.com").map((l) => l.href)).toEqual(["http://example.com/"]);
    expect(links("and www.example.com/offer").map((l) => l.href)).toEqual(["https://www.example.com/offer"]);
  });

  it("keeps the text around the link exactly as typed", () => {
    const parts = splitLinks("Join here: https://x.com/a today");
    expect(parts.map((p) => p.text).join("")).toBe("Join here: https://x.com/a today");
    expect(parts).toHaveLength(3);
  });

  it("leaves the full stop, comma or bracket after a link out of the link", () => {
    expect(links("Visit https://x.com/a.")[0].text).toBe("https://x.com/a");
    expect(links("(see https://x.com/a)")[0].text).toBe("https://x.com/a");
    expect(links("Is it https://x.com/a?")[0].text).toBe("https://x.com/a");
  });

  it("finds several links in one text", () => {
    expect(links("https://a.com and www.b.com")).toHaveLength(2);
  });

  it("never turns anything that could run code into a link", () => {
    for (const text of ["javascript:alert(1)", "data:text/html,<b>hi</b>", "mailto:a@b.com", "ftp://x.com/file", "vbscript:msgbox"]) {
      expect(links(text)).toHaveLength(0);
    }
  });

  it("ignores things that only look like addresses", () => {
    expect(links("http://localhost")).toHaveLength(0);
    expect(links("just some words. And more words.")).toHaveLength(0);
  });

  it("returns plain text untouched, and survives empty input", () => {
    expect(splitLinks("hello")).toEqual([{ text: "hello" }]);
    expect(splitLinks("")).toEqual([{ text: "" }]);
    expect(splitLinks(null)).toEqual([{ text: "" }]);
  });
});

describe("cutting a long text", () => {
  it("does not cut a link in half", () => {
    const text = "Read this: https://example.com/a-very-long-address-that-keeps-going for more";
    const cut = safeCut(text, 25); // 25 falls inside the address
    expect(text.slice(0, cut)).toBe("Read this: https://example.com/a-very-long-address-that-keeps-going");
  });

  it("cuts at the limit when it is not inside a link", () => {
    expect(safeCut("one two three four five", 10)).toBe(10);
    expect(safeCut("short", 100)).toBe(5);
  });
});
