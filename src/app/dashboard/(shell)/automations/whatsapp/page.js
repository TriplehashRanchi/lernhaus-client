import { redirect } from "next/navigation";

// WhatsApp automation opens on its first page.
export default function WhatsappAutomationPage() {
  redirect("/dashboard/automations/whatsapp/templates");
}
