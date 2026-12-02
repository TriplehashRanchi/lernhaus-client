"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { saveCertificateTemplate } from "@/app/dashboard/certificates/actions";
import { Button } from "@/components/ui/button";
import { CertificateView } from "@/components/certificates/certificate-view";
import { formatDate } from "@/lib/dates";
import { DEFAULT_BODY, DEFAULT_DESIGN, DEFAULT_TITLE, DESIGNS, MAX_SIGNATURES } from "@/lib/certificate-text";
import { shrinkImage } from "@/lib/shrink-image";

const input = "h-12 w-full rounded-xl border border-border bg-background px-4 text-base outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive";
const label = "mb-1.5 block text-[15px] font-medium";

function Err({ children }) {
  return children ? (
    <p role="alert" className="mt-1.5 text-sm text-destructive">
      {children}
    </p>
  ) : null;
}

// A small image picker that shows a local preview of the chosen file.
function ImagePick({ value, onPick, onClear, hint, id }) {
  return (
    // `relative` keeps the hidden file input beside its button. Without it the input lands far down the
    // page, and the browser scrolls the whole editor to reach it when "Upload image" is clicked.
    <div className="relative">
      <div className="flex h-24 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/40">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="max-h-full max-w-full object-contain" />
        ) : (
          <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
            <ImagePlus className="h-5 w-5" aria-hidden /> Upload image
          </label>
        )}
      </div>
      <input id={id} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && onPick(e.target.files[0])} />
      <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
        <span>{hint}</span>
        {value && (
          <button type="button" onClick={onClear} className="font-medium text-destructive hover:underline">
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

// Full-page certificate editor: the form on the left, the certificate as the student will get it
// on the right. `initial` is the saved design (or null for a new one).
export function CertificateEditor({ courses, initial, creatorName, fixedCourseId }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState({});
  const [courseId, setCourseId] = useState(fixedCourseId ?? courses[0]?.id ?? "");
  const [design, setDesign] = useState(initial?.design ?? DEFAULT_DESIGN);
  const [title, setTitle] = useState(initial?.title ?? DEFAULT_TITLE);
  const [body, setBody] = useState(initial?.body ?? DEFAULT_BODY);
  const [uniqueId, setUniqueId] = useState(initial?.uniqueId ?? true);
  // Each image is { url (what is shown), file (a new upload, if any) }.
  const [logo, setLogo] = useState({ url: initial?.logoUrl ?? null, file: null, removed: false });
  const [sigs, setSigs] = useState(
    (initial?.signatures?.length ? initial.signatures : [{ imageUrl: null, label: creatorName }]).map((s) => ({ url: s.imageUrl, file: null, label: s.label ?? "" }))
  );

  const course = courses.find((c) => c.id === courseId);
  const today = useMemo(() => formatDate(new Date()), []);
  const [preparing, setPreparing] = useState(0); // chosen pictures still being made smaller

  // The logo and signatures are sent together, so a large one is made smaller first.
  async function pickPicture(chosen, apply) {
    setPreparing((n) => n + 1);
    try {
      const file = await shrinkImage(chosen);
      apply({ url: URL.createObjectURL(file), file });
    } catch {
      toast.error(`Could not use ${chosen.name}. Try another picture.`);
    } finally {
      setPreparing((n) => n - 1);
    }
  }

  function submit() {
    const fd = new FormData();
    fd.set("courseId", courseId);
    fd.set("design", design);
    fd.set("title", title);
    fd.set("body", body);
    fd.set("uniqueId", uniqueId ? "1" : "0");
    if (logo.file) fd.set("logo", logo.file);
    if (logo.removed) fd.set("removeLogo", "1");
    fd.set("signatures", JSON.stringify(sigs.map((s) => ({ imageUrl: s.url && !s.file ? s.url : null, label: s.label }))));
    sigs.forEach((s, i) => s.file && fd.set(`signatureFile${i}`, s.file));
    startTransition(async () => {
      try {
        const res = await saveCertificateTemplate(fd);
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          toast.error(res?.error ?? "Could not save the certificate.");
          return;
        }
        toast.success("Certificate saved");
        router.push("/dashboard/certificates");
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <div className="cert-editor flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/certificates" aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full bg-muted hover:bg-slate-200/60">
            <X className="h-5 w-5" aria-hidden />
          </Link>
          <div>
            <p className="text-sm text-muted-foreground">{creatorName}</p>
            <h1 className="text-xl font-semibold leading-tight">{initial ? "Edit certificate" : "Create certificate"}</h1>
          </div>
        </div>
        <Button onClick={submit} disabled={pending || preparing > 0 || !courseId} className="h-11 px-6">
          {pending ? "Saving…" : initial ? "Save" : "Create"}
        </Button>
      </header>

      <div className="cert-editor-grid grid flex-1">
        <div className="cert-editor-form space-y-6 border-border p-4 sm:p-6">
          <div>
            <label htmlFor="cert-course" className={label}>
              Course
            </label>
            {fixedCourseId ? (
              <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-base">{course?.title}</p>
            ) : (
              <select id="cert-course" value={courseId} onChange={(e) => setCourseId(e.target.value)} className={input} aria-invalid={!!errors.courseId}>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
            <Err>{errors.courseId}</Err>
            <p className="mt-1.5 text-xs text-muted-foreground">Students get it automatically when they finish every lesson.</p>
          </div>

          <div>
            <span className={label}>Design</span>
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Certificate design">
              {DESIGNS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  role="radio"
                  aria-checked={design === d.id}
                  onClick={() => setDesign(d.id)}
                  className={`rounded-xl border-2 p-1.5 text-left transition ${design === d.id ? "border-brand-600 bg-brand-50" : "border-border hover:border-slate-300"}`}
                >
                  <div className="pointer-events-none overflow-hidden rounded-md shadow-sm">
                    <CertificateView design={d.id} title={title} body={body} logoUrl={logo.url} signatures={[]} studentName="Recipient Name" courseTitle={course?.title ?? "Course name"} creatorName={creatorName} date={today} code="CP-XXXX-XXXX" showId={false} />
                  </div>
                  <span className="mt-1.5 block px-1 text-sm font-medium">{d.name}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
            <span>
              <span className="block text-[15px] font-medium">Show a unique ID</span>
              <span className="block text-xs text-muted-foreground">Prints an ID and a link anyone can use to check it is real.</span>
            </span>
            <input type="checkbox" checked={uniqueId} onChange={(e) => setUniqueId(e.target.checked)} className="h-5 w-5" />
          </label>

          <div>
            <span className={label}>Logo</span>
            <ImagePick
              id="cert-logo"
              value={logo.url}
              hint="JPG, PNG or WebP"
              onPick={(chosen) => pickPicture(chosen, (picture) => setLogo({ ...picture, removed: false }))}
              onClear={() => setLogo({ url: null, file: null, removed: true })}
            />
            <Err>{errors.logo}</Err>
          </div>

          <div>
            <label htmlFor="cert-title" className={label}>
              Title
            </label>
            <input id="cert-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} className={input} aria-invalid={!!errors.title} />
            <p className="mt-1.5 text-xs text-muted-foreground">Use &lt;br&gt; to break the title into two lines</p>
            <Err>{errors.title}</Err>
          </div>

          <div>
            <label htmlFor="cert-body" className={label}>
              Message
            </label>
            <textarea id="cert-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={240} rows={3} className={`${input} h-auto py-3`} aria-invalid={!!errors.body} />
            <Err>{errors.body}</Err>
          </div>

          <div>
            <span className={label}>Signatures</span>
            <div className="space-y-4">
              {sigs.map((s, i) => (
                <div key={i} className="space-y-2 rounded-xl border border-border p-3">
                  <ImagePick
                    id={`cert-sig-${i}`}
                    value={s.url}
                    hint="Signature image on a white background"
                    onPick={(chosen) => pickPicture(chosen, (picture) => setSigs((x) => x.map((y, j) => (j === i ? { ...y, ...picture } : y))))}
                    onClear={() => setSigs((x) => x.map((y, j) => (j === i ? { ...y, url: null, file: null } : y)))}
                  />
                  <input
                    value={s.label}
                    onChange={(e) => setSigs((x) => x.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))}
                    placeholder="Name under the signature"
                    maxLength={60}
                    className={input}
                  />
                  {sigs.length > 1 && (
                    <button type="button" onClick={() => setSigs((x) => x.filter((_, j) => j !== i))} className="inline-flex items-center gap-1.5 text-sm font-medium text-destructive hover:underline">
                      <Trash2 className="h-4 w-4" aria-hidden /> Remove signature
                    </button>
                  )}
                </div>
              ))}
            </div>
            <Err>{errors.signatures}</Err>
            {sigs.length < MAX_SIGNATURES && (
              <button type="button" onClick={() => setSigs((x) => [...x, { url: null, file: null, label: "" }])} className="mt-3 inline-flex items-center gap-1.5 text-[15px] font-medium text-brand-700 hover:underline">
                <Plus className="h-4 w-4" aria-hidden /> Add signature
              </button>
            )}
          </div>
        </div>

        <div className="cert-editor-preview bg-slate-100 p-4 sm:p-8">
          <div className="cert-editor-sheet mx-auto max-w-4xl shadow-lg">
            <CertificateView
              design={design}
              title={title}
              body={body}
              logoUrl={logo.url}
              signatures={sigs.map((s) => ({ imageUrl: s.url, label: s.label }))}
              studentName="Recipient Name"
              courseTitle={course?.title ?? "Course name"}
              creatorName={creatorName}
              date={today}
              code="CP-XXXX-XXXX"
              showId={uniqueId}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
