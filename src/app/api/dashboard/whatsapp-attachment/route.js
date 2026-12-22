import { requireModule } from "@/lib/auth";
import { whatsappOn } from "@/lib/whatsapp";
import { saveAttachment } from "@/lib/whatsapp-attachment";

// Upload of the file a WhatsApp template carries (image, PDF or video). A request of its own, because a video is
// larger than a form action may be. Form fields: type (IMAGE, DOCUMENT or VIDEO) and file.
// Answers { url, name } or { error }.
export async function POST(request) {
  const { creator } = await requireModule("automations", "/dashboard/automations/whatsapp/templates/new");
  if (!whatsappOn() || creator.isDemo) return Response.json({ error: "WhatsApp is not available yet." }, { status: 404 });
  try {
    const form = await request.formData();
    const result = await saveAttachment(creator.id, String(form.get("type") ?? ""), form.get("file"));
    return Response.json(result, { status: result.error ? 400 : 200 });
  } catch (error) {
    console.error("whatsapp attachment upload failed", error?.message ?? error);
    return Response.json({ error: "The file could not be uploaded. Please try again." }, { status: 500 });
  }
}
