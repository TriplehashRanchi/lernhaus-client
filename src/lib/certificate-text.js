import { z } from "zod";

// Certificate wording rules. No database or server code here, so the editor in the browser can use it.

export const DEFAULT_TITLE = "Certificate<br>of Completion";
export const DEFAULT_BODY = "Congratulations! You've successfully completed this course.";
export const MAX_SIGNATURES = 2;

// The certificate designs a creator can choose from. How each one looks is in
// components/certificates/certificate-view.js.
export const DESIGNS = [
  { id: "violet", name: "Violet" },
  { id: "midnight", name: "Midnight" },
  { id: "gold", name: "Gold" },
  { id: "modern", name: "Modern" },
  { id: "mint", name: "Mint" },
];
export const DEFAULT_DESIGN = "violet";
export const isDesign = (id) => DESIGNS.some((d) => d.id === id);

export const templateSchema = z.object({
  title: z.string().trim().min(3, "Enter a title").max(60, "Use 60 characters or fewer"),
  body: z.string().trim().min(3, "Enter the message").max(240, "Use 240 characters or fewer"),
});

// "Certificate<br>of Completion" -> ["Certificate", "of Completion"]. Only <br> is understood,
// so the title can never carry markup.
export const titleLines = (title) => String(title ?? "").split(/<br\s*\/?>/i).map((l) => l.trim()).filter(Boolean).slice(0, 3);
