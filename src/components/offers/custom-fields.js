"use client";

import { useState } from "react";
import { CircleX, Info, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// The same limits as customFieldsSchema in lib/offers.js (not imported: that file pulls in server-only code).
const FIELD_TITLE_MAX = 80;
const FIELD_HELP_MAX = 200;
const MAX_CUSTOM_FIELDS = 10;
const MAX_OPTIONS = 20;

const field = "h-12 w-full rounded-lg border border-border bg-background px-4 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50";

// The questions buyers answer at checkout, set on the offer: a list with "Add custom field" and a remove button each.
export function CustomFields({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [help, setHelp] = useState("");
  const [optional, setOptional] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [type, setType] = useState("text");
  const [opts, setOpts] = useState(["", ""]); // the dropdown's options, one box each
  const [fixed, setFixed] = useState("");
  const [problem, setProblem] = useState("");

  const reset = () => (setTitle(""), setHelp(""), setOptional(false), setHidden(false), setType("text"), setOpts(["", ""]), setFixed(""), setProblem(""));
  const add = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!title.trim()) return setProblem("Enter a title");
    const options = type === "dropdown" ? [...new Set(opts.map((o) => o.trim()).filter(Boolean))] : [];
    if (type === "dropdown" && options.length < 2) return setProblem("Add at least two different options");
    if (hidden && !fixed.trim()) return setProblem("Enter the value for a hidden field");
    onChange([...value, { id: Math.random().toString(36).slice(2, 12), title: title.trim(), help: hidden ? "" : help.trim(), type, options, optional: hidden ? false : optional, hidden, value: hidden ? fixed.trim() : "" }]);
    setOpen(false);
    reset();
  };

  return (
    <div className="rounded-xl border border-border bg-background">
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          Custom field
          <span className="group relative inline-flex">
            <Info className="h-4 w-4 text-muted-foreground" aria-hidden />
            <span role="tooltip" className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 hidden w-64 rounded-lg bg-slate-900 px-4 py-3 text-sm font-normal text-white shadow-lg group-hover:block">
              On checkout page if you want to get some more information from your subscriber, you can add it here
            </span>
          </span>
        </h3>
        {value.length < MAX_CUSTOM_FIELDS && (
          <Dialog open={open} onOpenChange={(v) => (setOpen(v), !v && reset())}>
            <DialogTrigger className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-slate-200 px-5 text-base font-semibold outline-none hover:bg-slate-300/70 focus-visible:ring-3 focus-visible:ring-ring/50">
              <Plus className="h-5 w-5" aria-hidden /> Add field
            </DialogTrigger>
          <DialogContent className="gap-0 overflow-hidden p-0 ring-0 sm:max-w-lg">
            <form onSubmit={add}>
              <DialogHeader className="px-6 pt-6 sm:px-8">
                <DialogTitle className="text-center text-xl">Add custom field</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 px-6 py-6 sm:px-8">
                <select aria-label="Field type" value={type} onChange={(e) => (setType(e.target.value), setHidden(false), setProblem(""))} className={field}>
                  <option value="text">Short Text</option>
                  <option value="dropdown">Dropdown</option>
                </select>
                <div>
                  <input aria-label="Input title" value={title} onChange={(e) => (setTitle(e.target.value), setProblem(""))} maxLength={FIELD_TITLE_MAX} placeholder="Input title" autoComplete="off" aria-invalid={Boolean(problem)} className={`${field} aria-invalid:border-destructive`} />
                  {problem && <p role="alert" className="mt-1 text-sm text-destructive">{problem}</p>}
                </div>
                {type === "dropdown" && (
                  <div className="space-y-3 rounded-xl bg-muted/60 p-4">
                    <p className="text-sm font-semibold">Add Dropdown Options</p>
                    {opts.map((o, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <input aria-label={`Option ${i + 1}`} value={o} onChange={(e) => (setOpts((x) => x.map((y, k) => (k === i ? e.target.value : y))), setProblem(""))} maxLength={80} placeholder="Enter dropdown option" autoComplete="off" className={field} />
                        {opts.length > 1 && (
                          <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => setOpts((x) => x.filter((_, k) => k !== i))} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-500 hover:bg-red-200">
                            <CircleX className="h-6 w-6" aria-hidden />
                          </button>
                        )}
                      </div>
                    ))}
                    {opts.length < MAX_OPTIONS && (
                      <button type="button" onClick={() => setOpts((x) => [...x, ""])} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-4 text-sm font-medium text-primary hover:bg-primary/15">
                        <Plus className="h-4 w-4" aria-hidden /> Add options
                      </button>
                    )}
                  </div>
                )}
                {hidden ? (
                  <input aria-label="Value" value={fixed} onChange={(e) => (setFixed(e.target.value), setProblem(""))} maxLength={300} placeholder="Value saved with every order" autoComplete="off" className={field} />
                ) : (
                  <input aria-label="Help text" value={help} onChange={(e) => setHelp(e.target.value)} maxLength={FIELD_HELP_MAX} placeholder="Help text (optional)" autoComplete="off" className={field} />
                )}
                {type === "text" && (
                <label className="flex cursor-pointer items-center gap-3 text-base" title="A static field: buyers don't see it at checkout. Its value is saved with every order.">
                  <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} className="h-5 w-5 accent-primary" />
                  Hidden field
                </label>
                )}
                {!hidden && (
                  <label className="flex cursor-pointer items-center gap-3 text-base">
                    <input type="checkbox" checked={optional} onChange={(e) => setOptional(e.target.checked)} className="h-5 w-5 accent-primary" />
                    Optional field
                  </label>
                )}
                <button type="submit" className="h-12 w-full rounded-lg bg-primary text-base font-semibold text-primary-foreground hover:opacity-90">
                  Add
                </button>
              </div>
            </form>
          </DialogContent>
          </Dialog>
        )}
      </div>

      {value.length > 0 && (
        <ul className="space-y-2 border-t border-border px-5 py-4">
          {value.map((f) => (
            <li key={f.id} className="flex items-center gap-3 rounded-xl bg-muted/60 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium">{f.title}</p>
                <p className="text-xs text-muted-foreground">{f.hidden ? `Hidden · ${f.value}` : `${f.type === "dropdown" ? `Dropdown · ${f.options.length} options` : "Short text"} · ${f.optional ? "Optional" : "Required"}${f.help ? ` · ${f.help}` : ""}`}</p>
              </div>
              <button type="button" aria-label={`Remove ${f.title}`} onClick={() => onChange(value.filter((x) => x.id !== f.id))} className="shrink-0 text-red-500 hover:text-red-600">
                <Trash2 className="h-5 w-5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
