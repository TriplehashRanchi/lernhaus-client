import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Award, ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { CertificateView } from "@/components/certificates/certificate-view";
import { CopyLinkButton } from "@/components/certificates/copy-link-button";
import { EmptyState } from "@/components/empty-state";
import Loading from "./loading";

export const metadata = { title: "My certificates" };

// Every certificate the signed-in student has earned, newest first. A certificate taken back by a
// refund is left out.
async function Certificates() {
  await connection(); // the session is per request
  const user = await requireStudent("/learn/certificates");
  const certificates = await db.certificate.findMany({
    where: { userId: user.id, revokedAt: null },
    orderBy: { issuedAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-7xl sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-background">
      <div className="pb-4 sm:px-6 sm:pb-5 sm:pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">My certificates</h1>
        <p className="mt-1 text-sm text-muted-foreground">Open a certificate to download it, or copy its link to share.</p>
      </div>

      {certificates.length === 0 ? (
        <div className="border-border sm:border-t sm:p-6">
          <EmptyState icon={Award} title="No certificates yet" description="Finish every lesson of a course that offers a certificate and it will show up here." />
        </div>
      ) : (
        <ul className="grid gap-3 border-border sm:gap-5 sm:border-t sm:p-6 sm:grid-cols-2 lg:grid-cols-3">
          {certificates.map((c) => {
            const path = `/certificates/${c.code}`;
            return (
              <li key={c.id} className="flex flex-col rounded-2xl border border-border bg-background p-3">
                <Link href={path} aria-label={`Open the certificate for ${c.courseTitle}`} className="block">
                  <div className="overflow-hidden rounded-xl border border-border">
                    <CertificateView
                      design={c.design}
                      title={c.title}
                      body={c.body}
                      logoUrl={c.logoUrl}
                      signatures={c.signatures}
                      studentName={c.studentName}
                      courseTitle={c.courseTitle}
                      creatorName={c.creatorName}
                      date={formatDate(c.issuedAt)}
                      code={c.code}
                      showId={c.showId}
                    />
                  </div>
                </Link>
                <div className="flex flex-1 flex-col px-1 pt-3">
                  <h2 className="line-clamp-2 break-words text-lg font-semibold leading-snug">{c.courseTitle}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {c.creatorName}
                    <span className="block">Issued {formatDate(c.issuedAt)}</span>
                  </p>
                  <div className="mt-auto flex items-center gap-2 pt-4">
                    <Link href={path} className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-brand-50 px-4 text-sm font-semibold text-brand-700 hover:bg-brand-100">
                      <ExternalLink className="h-4 w-4" aria-hidden /> View certificate
                    </Link>
                    <CopyLinkButton path={path} iconOnly />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function CertificatesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Certificates />
    </Suspense>
  );
}
