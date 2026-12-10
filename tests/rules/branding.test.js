import { describe, expect, it, vi } from "vitest";

// An academy's emails carry its own name, colour and logo, never AcademyPilot's.

vi.mock("@/lib/site", async (importOriginal) => {
  const original = await importOriginal();
  const brand = original.site;
  return {
    ...original,
    isAcademy: () => true,
    site: {
      ...brand,
      id: "test",
      mode: "academy",
      name: "Test Academy",
      wordmark: null,
      supportEmail: "help@test-academy.example.test",
      colors: { ...brand.colors, 600: "#123456" },
      assets: { ...brand.assets, emailLogo: { file: "customers/test/email-logo.png", width: 200, height: 50 } },
    },
  };
});

import { accessEmail, loginCodeEmail } from "@/lib/email-templates";

describe("academy email branding", () => {
  it("the sign-in code email", () => {
    const mail = loginCodeEmail({ code: "123456", minutes: 10, name: "Asha" });
    expect(mail.subject).toBe("123456 is your Test Academy login code");
    expect(mail.html).toContain("Team Test Academy");
    expect(mail.html).toContain('width="200" height="50"');
    expect(mail.html).toContain("help@test-academy.example.test");
    expect(`${mail.subject}${mail.text}${mail.html}`).not.toMatch(/academypilot/i);
  });

  it("the purchase receipt", () => {
    const mail = accessEmail({
      name: "Asha",
      offerTitle: "Vastu Foundation",
      creatorName: "Test Academy",
      amountLabel: "₹999",
      paid: true,
      when: "10 Dec 2026",
      reference: "order_1",
      loginUrl: "https://academy.example.test/login",
    });
    expect(mail.html).toContain("background:#123456");
    expect(`${mail.subject}${mail.text}${mail.html}`).not.toMatch(/academypilot/i);
  });
});
