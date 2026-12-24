import { requireModule } from "@/lib/auth";
import { whatsappOn } from "@/lib/whatsapp";
import { saveProfilePicture } from "@/lib/whatsapp-attachment";

// Upload of the picture of the WhatsApp business profile. A request of its own, because a form action may not be
// as large as the picture. Form field: file. Answers { url } or { error }.
export async function POST(request) {
  const { creator } = await requireModule("automations", "/dashboard/automations/whatsapp/account");
  if (!whatsappOn() || creator.isDemo) return Response.json({ error: "WhatsApp is not available yet." }, { status: 404 });
  try {
    const form = await request.formData();
    const result = await saveProfilePicture(creator.id, form.get("file"));
    return Response.json(result, { status: result.error ? 400 : 200 });
  } catch (error) {
    console.error("whatsapp profile picture upload failed", error?.message ?? error);
    return Response.json({ error: "The picture could not be uploaded. Please try again." }, { status: 500 });
  }
}
