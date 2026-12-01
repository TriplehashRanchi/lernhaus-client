"use client";

import { useRef, useState } from "react";
import { toast } from "@/components/toast";
import { Upload } from "lucide-react";
import { uploadGameIcon } from "@/app/dashboard/gamification/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// "Upload" or "Choose from collection", with a preview of what is chosen.
//   options: ids of the built-in icons   render(value, className): draws one
export function IconPicker({ value, onChange, options, render, hint, error }) {
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("image", file);
      const res = await uploadGameIcon(fd);
      if (!res?.ok) {
        toast.error(res?.error ?? "Could not upload the image.");
        return;
      }
      onChange(res.url);
      setOpen(false);
    } catch {
      toast.error("Network problem. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    // `relative` keeps the hidden file input beside its button, so choosing a file never scrolls the page.
    <div className="relative">
      <div className="flex flex-wrap items-center gap-4">
        {render(value, "h-16 w-16")}
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-label="Choose an image" onChange={pick} />
        <Button type="button" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()} className="h-10 px-4">
          <Upload aria-hidden /> {uploading ? "Uploading…" : "Upload"}
        </Button>
        <Button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="h-10 px-4">
          Choose from collection
        </Button>
      </div>
      {open && (
        <div role="radiogroup" aria-label="Icon collection" className="mt-3 flex flex-wrap gap-2 rounded-xl border border-border bg-surface p-3">
          {options.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={value === id}
              aria-label={id}
              onClick={() => {
                onChange(id);
                setOpen(false);
              }}
              className={cn("rounded-xl border-2 p-1.5 transition", value === id ? "border-brand-600 bg-brand-50" : "border-transparent hover:bg-muted")}
            >
              {render(id, "h-12 w-12")}
            </button>
          ))}
        </div>
      )}
      <p className={cn("mt-2 text-xs", error ? "text-destructive" : "text-muted-foreground")}>{error ?? hint}</p>
    </div>
  );
}
