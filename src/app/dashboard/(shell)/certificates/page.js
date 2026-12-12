import { Award } from "lucide-react";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { EmptyState } from "@/components/empty-state";
import { CertificateActions } from "@/components/certificates/certificate-actions";
import { CreateCertificateButton } from "@/components/certificates/create-certificate-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Certificates" };

const divider = "relative px-4 py-5 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";

export default async function CertificatesPage() {
  const { creator } = await requireModule("certificates", "/dashboard/certificates");

  const templates = await db.certificateTemplate.findMany({
    where: { creatorId: creator.id },
    orderBy: { createdAt: "desc" },
    include: { course: { select: { id: true, title: true } } },
  });
  const sent = await db.certificate.groupBy({
    by: ["courseId"],
    where: { course: { creatorId: creator.id }, revokedAt: null },
    _count: { _all: true },
  });
  const sentByCourse = new Map(sent.map((s) => [s.courseId, s._count._all]));

  // A certificate belongs to a course that has none yet. When there is no such course, the button says why.
  const [total, free] = await Promise.all([
    db.course.count({ where: { creatorId: creator.id, status: { not: "ARCHIVED" } } }),
    db.course.count({ where: { creatorId: creator.id, status: { not: "ARCHIVED" }, certificateTemplate: null } }),
  ]);
  const blocked = free > 0 ? null : total === 0 ? "Create a course first. A certificate belongs to a course." : "All your courses already have a certificate. Open one below to edit it.";
  const create = <CreateCertificateButton blocked={blocked} />;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Certificates</h1>
        {create}
      </div>

      {templates.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Create your first certificate"
          description="Reward students for finishing a course. They get a certificate they can download and share the moment they complete the last lesson."
        />
      ) : (
        <section aria-label="Certificates" className="overflow-hidden rounded-2xl border border-border bg-background">
          <div className="overflow-x-auto">
            <table className="stack-table w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-5 font-semibold">Course</th>
                  <th scope="col" className={divider}>Status</th>
                  <th scope="col" className={divider}>Total sent</th>
                  <th scope="col" className={divider}>Created</th>
                  <th scope="col" className={cn(divider, "text-right")}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {templates.map((t) => (
                  <tr key={t.id} className="border-b border-border align-middle last:border-0">
                    <td className="px-6 py-4">
                      <p className="font-medium">{t.course.title}</p>
                      <p className="mt-0.5 text-muted-foreground">{t.title.replace(/<br\s*\/?>/gi, " ")}</p>
                    </td>
                    <td data-label="Status" className="px-4 py-4">
                      <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", t.active ? "bg-green-600 text-white" : "bg-slate-200 text-slate-700")}>
                        {t.active ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td data-label="Total sent" className="px-4 py-4 font-medium">{sentByCourse.get(t.courseId) ?? 0}</td>
                    <td data-label="Created" className="whitespace-nowrap px-4 py-4">{formatDate(t.createdAt)}</td>
                    <td className="px-4 py-4">
                      <CertificateActions template={{ id: t.id, courseId: t.courseId, active: t.active, title: t.course.title }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
