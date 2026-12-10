import { notFound } from "next/navigation";
import { Mail, MapPin, Phone } from "lucide-react";
import { PublicFrame } from "@/components/public/frame";
import { site } from "@/lib/site";

// Who runs this academy and how to reach them (customers/<id>/brand.js "legal"). Payment providers
// check for this page before they activate an account.
export const metadata = { title: "Contact Us" };

export default function ContactPage() {
  const legal = site.legal;
  if (!legal) notFound();
  return (
    <PublicFrame>
      <main className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Contact Us</h1>
        <p className="mt-3 text-muted-foreground">Questions about a course, a payment or your account? We are happy to help.</p>
        <dl className="mt-8 space-y-5 text-slate-700">
          <div>
            <dt className="text-sm font-semibold uppercase tracking-wide text-slate-500">Business</dt>
            <dd className="mt-1 text-lg font-semibold text-slate-900">{legal.businessName}</dd>
          </div>
          <div className="flex gap-3">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden />
            <div>
              <dt className="sr-only">Address</dt>
              <dd>{legal.address}</dd>
            </div>
          </div>
          <div className="flex gap-3">
            <Phone className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden />
            <div>
              <dt className="sr-only">Phone</dt>
              <dd>{legal.phone}</dd>
            </div>
          </div>
          <div className="flex gap-3">
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden />
            <div>
              <dt className="sr-only">Email</dt>
              <dd>
                <a href={`mailto:${legal.email}`} className="font-medium text-brand-700 underline underline-offset-2">{legal.email}</a>
              </dd>
            </div>
          </div>
        </dl>
      </main>
    </PublicFrame>
  );
}
