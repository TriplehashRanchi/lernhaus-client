"use client";

import Link from "next/link";
import { Pause, Pencil, Play, Trash2 } from "lucide-react";
import { deleteCertificateTemplate, setCertificateActive } from "@/app/dashboard/certificates/actions";
import { useRunner } from "@/components/courses/use-runner";
import { askConfirm } from "@/components/confirm";

// Edit, pause / resume and delete for one certificate design.
export function CertificateActions({ template }) {
  const { run, pending } = useRunner();
  const btn = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50";
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Link href={`/dashboard/certificates/${template.courseId}`} className={btn}>
        <Pencil className="h-4 w-4" aria-hidden /> Edit
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => setCertificateActive(template.id, !template.active), { success: template.active ? "Certificate paused" : "Certificate resumed" })}
        className={btn}
      >
        {template.active ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
        {template.active ? "Pause" : "Resume"}
      </button>
      <button
        type="button"
        disabled={pending}
        aria-label={`Delete the certificate for ${template.title}`}
        onClick={async () => {
          if (await askConfirm({ title: "Delete certificate", message: `Are you sure you want to delete the certificate for "${template.title}"? Certificates students already earned stay valid.` })) {
            run(() => deleteCertificateTemplate(template.id), { success: "Certificate deleted" });
          }
        }}
        className={`${btn} text-destructive`}
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
