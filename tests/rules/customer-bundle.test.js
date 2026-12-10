import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { customerBrandPath } from "../../customers/resolve.mjs";
import { checkBrand } from "@/lib/brand-check";
import { brandFor } from "@/lib/customers";

// A deployment's pages carry only its own customer's brand: the other customers (names, addresses,
// policies) must never reach its browsers.

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

describe("the deployment's own brand only", () => {
  it("next.config picks one brand file by name", () => {
    expect(customerBrandPath(undefined)).toBe("./customers/academypilot/brand.js");
    expect(customerBrandPath("astrohealer")).toBe("./customers/astrohealer/brand.js");
    expect(() => customerBrandPath("nope")).toThrow(/Unknown customer: nope/);
    expect(() => customerBrandPath("../secrets")).toThrow(/Unknown customer/);
  });

  it("site.js never imports the list of all customers", () => {
    for (const file of ["src/lib/site.js", "src/lib/brand-check.js"]) {
      expect(read(file)).not.toMatch(/customers\/index|@\/lib\/customers"/);
    }
  });

  it("no page hard-codes AcademyPilot's orange instead of the brand colour", () => {
    const offenders = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(path.join(process.cwd(), dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (rel.endsWith(".js") && !rel.includes("components/marketing/") && /#f25c1f/i.test(read(rel))) offenders.push(rel);
      }
    };
    walk("src");
    expect(offenders).toEqual([]);
  });

  it("an academy's school link must be a valid page link", () => {
    const academy = { ...brandFor("astrohealer") };
    expect(() => checkBrand({ ...academy, school: { slug: "Bad Slug" } })).toThrow(/school.slug/);
    expect(() => checkBrand({ ...academy, school: { slug: "demo" } })).toThrow(/school.slug/);
  });
});
