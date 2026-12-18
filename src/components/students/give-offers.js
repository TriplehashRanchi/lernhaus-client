"use client";

import { useState } from "react";
import { PackagePlus } from "lucide-react";
import { giveStudentOffers, offersForStudent, revokeOffer } from "@/app/dashboard/students/actions";
import { askConfirm } from "@/components/confirm";
import { useRunner } from "@/components/courses/use-runner";
import { toast } from "@/components/toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// The "Give offers" button on a Students row: pick more of the school's offers for a student who is already in it.
export function GiveOffers({ userId, name }) {
  const { run, pending } = useRunner();
  const [open, setOpen] = useState(false);
  const [offers, setOffers] = useState(null);
  const [picked, setPicked] = useState([]);
  const [problem, setProblem] = useState("");

  const load = async () => {
    setOffers(null);
    setProblem("");
    const res = await offersForStudent(userId);
    if (res?.error) setProblem(res.error);
    else setOffers(res.offers);
  };
  const revoke = async (o) => {
    const ok = await askConfirm({
      title: "Revoke offer",
      message: `${name} will lose every course this offer gave them, and their progress and certificates for those courses are erased. Courses from other offers stay.`,
      action: "Revoke offer",
    });
    if (ok) run(() => revokeOffer(userId, o.id), { onDone: () => (toast.success("Offer revoked"), load()) });
  };
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const submit = () => {
    if (!picked.length) return toast.error("Select an offer first.");
    run(() => giveStudentOffers(userId, picked), {
      onDone: (res) => {
        setOpen(false);
        toast.success(`${res.given === 1 ? "1 offer" : `${res.given} offers`} given to ${name}${res.skipped ? `, ${res.skipped} already had` : ""}`);
      },
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        setPicked([]);
        if (v) load();
      }}
    >
      <DialogTrigger aria-label={`Give offers to ${name}`} title="Give offers" className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-slate-700 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50">
        <PackagePlus className="h-5 w-5" aria-hidden />
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] gap-0 overflow-hidden p-0 ring-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border px-6 py-5 sm:px-8">
          <DialogTitle className="text-xl">Give offers to {name}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto px-6 py-6 sm:px-8">
          {problem && <p className="text-sm text-destructive">{problem}</p>}
          {!problem && offers === null && <p className="text-sm text-muted-foreground">Loading…</p>}
          {offers?.length === 0 && <p className="text-sm text-muted-foreground">No published offers with courses yet.</p>}
          {offers?.map((o) => {
            const on = o.has || picked.includes(o.id);
            return (
              <div key={o.id} className={`flex min-h-16 items-center gap-4 rounded-xl bg-muted/60 px-5 py-3 text-base ${o.has && !o.given ? "text-slate-500" : ""}`}>
                <span className="min-w-0 flex-1 break-words font-medium">{o.title}</span>
                {o.has && <span className="shrink-0 text-sm text-slate-500">Already has</span>}
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={o.title}
                  disabled={o.has && !o.given}
                  onClick={() => (o.given ? revoke(o) : toggle(o.id))}
                  className={`relative h-7 w-12 shrink-0 rounded-full outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 ${on ? "bg-primary" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : ""}`} />
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 border-t border-border px-6 py-5 sm:px-8">
          <span className="text-sm text-muted-foreground">{picked.length ? `${picked.length} selected` : "Select the offers to give"}</span>
          <button type="button" onClick={submit} disabled={pending || !picked.length} className="ml-auto h-12 rounded-lg bg-primary px-8 text-base font-semibold text-primary-foreground disabled:opacity-50">
            {pending ? "Giving…" : "Give offers"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
