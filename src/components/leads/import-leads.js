"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Upload, X } from "lucide-react";
import { importLeadsFile } from "@/app/dashboard/leads/actions";
import { useRunner } from "@/components/courses/use-runner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const btn = "inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-3.5 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50";
const SAMPLE = 'Name,Phone,Email,Tags,Custom column 1,Custom column 2,Custom column 3,Custom column 4,Custom column 5,Custom column 6\r\nAsha Rao,9812345678,asha@example.com,"hot, webinar",,,,,,\r\n';

const Tile = ({ n, label, cls }) => (
  <div className={`rounded-xl px-2 py-4 ${cls}`}>
    <p className="text-2xl font-semibold">{n}</p>
    <p className="text-xs font-medium">{label}</p>
  </div>
);

// "Import": add many leads from a .csv or .xlsx file.
export function ImportLeads() {
  const { run, pending } = useRunner();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [over, setOver] = useState(false);

  const reset = () => (setFile(null), setResult(null));
  const sample = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["﻿", SAMPLE], { type: "text/csv;charset=utf-8" }));
    link.download = "leads-sample.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };
  const upload = () => {
    const fd = new FormData();
    fd.set("file", file);
    run(() => importLeadsFile(fd), { onDone: setResult });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (setOpen(v), !v && reset())}>
      <DialogTrigger className={btn}>
        <Upload className="h-4 w-4" aria-hidden /> Import
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] gap-0 overflow-y-auto p-0 ring-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border px-6 py-5">
          <DialogTitle className="text-xl">Import leads</DialogTitle>
          <DialogDescription>Add many leads at once from a spreadsheet.</DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-5 px-6 py-6">
            <div className="grid grid-cols-3 gap-3 text-center">
              <Tile n={result.added} label="Added" cls="bg-green-50 text-green-700" />
              <Tile n={result.duplicates} label="Skipped" cls="bg-amber-50 text-amber-700" />
              <Tile n={result.invalid} label="Problems" cls={result.invalid ? "bg-red-50 text-red-700" : "bg-muted text-muted-foreground"} />
            </div>
            {result.duplicates > 0 && <p className="text-sm text-muted-foreground">Skipped leads are already in your list (same phone or email), so they were left as they are.</p>}
            {result.problems.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold">Rows that could not be added</p>
                <ul className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
                  {result.problems.map((p) => (
                    <li key={p.row} className="flex gap-2">
                      <span className="shrink-0 font-medium text-foreground">Row {p.row}</span> {p.error}
                    </li>
                  ))}
                  {result.invalid > result.problems.length && <li>…and {result.invalid - result.problems.length} more</li>}
                </ul>
              </div>
            )}
            <button type="button" onClick={() => setOpen(false)} className="h-11 w-full rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground">
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-5 px-6 py-6">
            {file ? (
              <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-green-100 text-green-700">
                  <FileSpreadsheet className="h-6 w-6" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{file.name}</span>
                  <span className="text-xs text-muted-foreground">{Math.max(1, Math.round(file.size / 1024))} KB · ready to upload</span>
                </span>
                <button type="button" onClick={() => setFile(null)} aria-label="Remove file" className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted">
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ) : (
              <label
                htmlFor="lead-file"
                onDragOver={(e) => (e.preventDefault(), setOver(true))}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => (e.preventDefault(), setOver(false), setFile(e.dataTransfer.files?.[0] ?? null))}
                className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${over ? "border-brand-500 bg-brand-50" : "border-border hover:border-slate-300 hover:bg-muted/40"}`}
              >
                <span className="grid size-14 place-items-center rounded-full bg-brand-50 text-brand-600">
                  <Upload className="h-6 w-6" aria-hidden />
                </span>
                <span className="mt-1 text-base font-semibold">Choose a file or drag it here</span>
                <span className="text-sm text-muted-foreground">.csv or .xlsx, up to 5,000 leads</span>
              </label>
            )}
            <input id="lead-file" type="file" accept=".csv,.xlsx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="sr-only" />

            <div className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
              <p className="mb-1.5 font-semibold text-foreground">What to put in your file</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Start your file with these 4 columns: <span className="font-medium text-foreground">Name, Phone, Email and Tags</span>.</li>
                <li>Separate several tags with commas, like hot, webinar.</li>
                <li>Want to keep more details, like City or Budget? Add a column for each, with any name. You can add as many as you like.</li>
              </ul>
            </div>

            <button type="button" onClick={sample} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
              <Download className="h-4 w-4" aria-hidden /> Download a sample file
            </button>

            <button type="button" disabled={pending || !file} onClick={upload} className="h-11 w-full rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
              {pending ? "Uploading…" : "Upload leads"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
