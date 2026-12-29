import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BadgeCheck, ShieldX } from "lucide-react";
import { db } from "@/lib/db";
import { normalizeCertificateCode } from "@/lib/certificates";
import { formatDate } from "@/lib/dates";
import { CertificateView } from "@/components/certificates/certificate-view";
import { AutoPrint } from "@/components/certificates/auto-print";
import { PrintButton } from "@/components/certificates/print-button";
import Loading from "./loading";

async function load(rawCode) {
  await connection();
  return db.certificate.findUnique({ where: { code: normalizeCertificateCode(rawCode) } });
}

export async function generateMetadata({ params }) {
  const { code } = await params;
  const cert = await load(code);
  return { title: cert ? `Certificate: ${cert.studentName}` : "Certificate", robots: { index: false } };
}

// Public page: anyone with the ID can see the certificate and whether it is still valid.
async function Certificate({ params, searchParams }) {
  const { code } = await params;
  const { download, embed } = await searchParams;
  const cert = await load(code);
  if (!cert) notFound();
  // "?embed=1" is the picture of the certificate in the mobile app: just the sheet, with nothing around it.
  if (embed === "1") {
    return (
      <div className="overflow-hidden">
        <CertificateView
          design={cert.design}
          title={cert.title}
          body={cert.body}
          logoUrl={cert.logoUrl}
          signatures={cert.signatures}
          studentName={cert.studentName}
          courseTitle={cert.courseTitle}
          creatorName={cert.creatorName}
          date={formatDate(cert.issuedAt)}
          code={cert.code}
          showId={cert.showId}
        />
      </div>
    );
  }
  const valid = !cert.revokedAt;
  // "?download=1" (the Download button in the congratulations popup) opens the print dialog straight away.
  const autoPrint = valid && download === "1";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      {autoPrint && <AutoPrint />}
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        {valid ? (
          <p className="inline-flex items-center gap-2 rounded-full bg-green-100 px-4 py-2 text-sm font-semibold text-green-800">
            <BadgeCheck className="h-5 w-5" aria-hidden /> Valid certificate · issued {formatDate(cert.issuedAt)}
          </p>
        ) : (
          <p className="inline-flex items-center gap-2 rounded-full bg-red-100 px-4 py-2 text-sm font-semibold text-red-800">
            <ShieldX className="h-5 w-5" aria-hidden /> This certificate is no longer valid
          </p>
        )}
        {valid && <PrintButton />}
      </div>
      <div className="certificate-print shadow-lg">
        <CertificateView
          design={cert.design}
          title={cert.title}
          body={cert.body}
          logoUrl={cert.logoUrl}
          signatures={cert.signatures}
          studentName={cert.studentName}
          courseTitle={cert.courseTitle}
          creatorName={cert.creatorName}
          date={formatDate(cert.issuedAt)}
          code={cert.code}
          showId={cert.showId}
        />
      </div>
    </main>
  );
}

export default function CertificatePage({ params, searchParams }) {
  return (
    <Suspense fallback={<Loading />}>
      <Certificate params={params} searchParams={searchParams} />
    </Suspense>
  );
}
