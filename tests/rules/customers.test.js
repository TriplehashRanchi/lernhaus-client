import { describe, expect, it } from "vitest";
import { brandFor, checkBrand } from "@/lib/customers";
import { isAcademy, site } from "@/lib/site";

// Each deployment picks its customer folder (customers/<id>/brand.js) with NEXT_PUBLIC_CUSTOMER.

const academy = (overrides = {}) => ({
  ...brandFor("academypilot"),
  id: "test",
  mode: "academy",
  school: { slug: "test-school" },
  legal: { businessName: "Test Pvt Ltd", address: "1 Road", phone: "+91 1", email: "a@example.test" },
  ...overrides,
});

describe("customer settings", () => {
  it("defaults to AcademyPilot as a marketplace", () => {
    const brand = brandFor(undefined);
    expect(brand.name).toBe("AcademyPilot");
    expect(brand.mode).toBe("marketplace");
    expect(brand.wordmark).toEqual(["academy", "pilot"]);
    expect(brandFor("")).toBe(brand);
  });

  it("refuses an unknown customer, so a typo never ships the wrong branding", () => {
    expect(() => brandFor("nope")).toThrow(/Unknown customer: nope/);
  });

  it("an academy needs its school and legal details", () => {
    expect(() => checkBrand(academy({ school: null }))).toThrow(/missing school.slug/);
    expect(() => checkBrand(academy({ legal: null }))).toThrow(/missing legal/);
    expect(() => checkBrand(academy())).not.toThrow();
  });

  it("a login-page picture, when given, has its file and size", () => {
    const withPicture = (loginImage) => ({ ...brandFor("academypilot"), assets: { ...brandFor("academypilot").assets, loginImage } });
    expect(() => checkBrand(withPicture({ file: "/customers/x/login.jpg" }))).toThrow(/missing assets.loginImage.width/);
    expect(() => checkBrand(withPicture({ file: "/customers/x/login.jpg", width: 1600, height: 1000 }))).not.toThrow();
  });

  it("every customer needs a name, colours and assets", () => {
    expect(() => checkBrand({ ...brandFor("academypilot"), name: "" })).toThrow(/missing name/);
    expect(() => checkBrand({ ...brandFor("academypilot"), colors: { 600: "#000" } })).toThrow(/missing colors.50/);
    expect(() => checkBrand({ ...brandFor("academypilot"), mode: "shop" })).toThrow(/mode/);
  });

  it("this test run is AcademyPilot's marketplace", () => {
    expect(site.name).toBe("AcademyPilot");
    expect(isAcademy()).toBe(false);
  });
});
