import { describe, expect, it } from "vitest";
import { markdownToBlocks } from "@/lib/simple-markdown";
import { brandFor, checkBrand } from "@/lib/customers";

// Policy pages (Terms, Privacy, Refund) are written in the customer folder as simple markdown.

describe("simple markdown", () => {
  it("reads headings, paragraphs and lists", () => {
    expect(markdownToBlocks("## A\n\nHello\nthere\n\n- x\n- y\n\n### B")).toEqual([
      { type: "h2", text: "A" },
      { type: "p", text: "Hello there" },
      { type: "ul", items: ["x", "y"] },
      { type: "h3", text: "B" },
    ]);
  });

  it("keeps any HTML as plain text", () => {
    expect(markdownToBlocks("<script>alert(1)</script>")).toEqual([{ type: "p", text: "<script>alert(1)</script>" }]);
  });

  it("an empty policy has no blocks", () => {
    expect(markdownToBlocks("")).toEqual([]);
    expect(markdownToBlocks(undefined)).toEqual([]);
  });
});

describe("the Astrohealer customer", () => {
  it("is a complete academy", () => {
    const brand = brandFor("astrohealer");
    expect(() => checkBrand(brand)).not.toThrow();
    expect(brand.mode).toBe("academy");
    expect(brand.school.slug).toBe("astrohealer");
    expect(brand.legal.address).toContain("Vashi Plaza");
    for (const policy of ["terms", "privacy", "refund"]) expect(brand.policies[policy].length).toBeGreaterThan(200);
  });
});

describe("AcademyPilot", () => {
  it("has its policies and contact details, which the app stores ask for", () => {
    const brand = brandFor("academypilot");
    for (const policy of ["terms", "privacy", "refund"]) expect(brand.policies[policy].length).toBeGreaterThan(200);
    for (const field of ["businessName", "address", "phone", "email"]) expect(brand.legal[field]).toBeTruthy();
  });
});
