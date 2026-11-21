import { Download } from "lucide-react";
import { db } from "@/lib/db";
import { formatBytes } from "@/lib/lesson-files";
import { signedDownloadUrl } from "@/lib/r2";
import { ResourcesToggle } from "@/components/learn/resources-toggle";

// A grey document with a folded corner, like the file icon in the design.
function FileIcon() {
  return (
    <span aria-hidden className="relative block h-10 w-8 shrink-0">
      <span className="absolute inset-0 bg-slate-300 [clip-path:polygon(0_0,66%_0,100%_26%,100%_100%,0_100%)]" />
      <span className="absolute right-0 top-0 h-[26%] w-[34%] bg-black/10 [clip-path:polygon(0_0,100%_100%,0_100%)]" />
    </span>
  );
}

// "sa-1.pdf" -> "PDF"
const kind = (name) => (/\.([A-Za-z0-9]{1,5})$/.exec(name)?.[1] ?? "file").toUpperCase();

// The files attached to a lesson (Resources), shown under the lesson. The page has already
// checked that this student may open the lesson; each link then works for an hour and saves the file
// under its own name.
export async function LessonAttachments({ lessonId }) {
  const rows = await db.lessonAttachment.findMany({ where: { lessonId }, orderBy: { position: "asc" } });
  if (rows.length === 0) return null;
  const files = await Promise.all(
    rows.map(async (r) => {
      let url = null;
      try {
        url = await signedDownloadUrl(r.filePath, 3600, r.name);
      } catch {
        // A file that cannot be reached is shown without a button rather than breaking the lesson.
      }
      return { ...r, url };
    })
  );

  return (
    <ResourcesToggle count={files.length}>
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {files.map((f) => (
          <li key={f.id} className="flex min-w-0 items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <FileIcon />
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold text-slate-900">{f.name}</p>
              <p className="mt-0.5 text-sm text-slate-500">
                {kind(f.name)} · {formatBytes(f.fileSize)}
              </p>
            </div>
            {f.url ? (
              <a
                href={f.url}
                download={f.name}
                aria-label={`Download ${f.name}`}
                title="Download"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700"
              >
                <Download className="h-5 w-5" aria-hidden />
              </a>
            ) : (
              <span className="shrink-0 text-xs text-slate-500">Unavailable</span>
            )}
          </li>
        ))}
      </ul>
    </ResourcesToggle>
  );
}
