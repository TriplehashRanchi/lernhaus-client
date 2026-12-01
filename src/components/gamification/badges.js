"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Award, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteBadgeAction, saveBadgeAction } from "@/app/dashboard/gamification/actions";
import { useRunner } from "@/components/courses/use-runner";
import { EmptyState } from "@/components/empty-state";
import { IconPicker } from "@/components/gamification/icon-picker";
import { BadgeIcon } from "@/components/gamification/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BADGE_COLLECTION, BADGE_NAME_MAX } from "@/lib/gamification-meta";
import { askConfirm } from "@/components/confirm";

const big = "h-11 px-5 text-sm font-semibold";

// Mounted fresh each time the window opens. `badge` is null for a new one.
function BadgeForm({ badge, pointName, onDone }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(badge?.name ?? "");
  const [icon, setIcon] = useState(badge?.icon ?? "bronze");
  const [threshold, setThreshold] = useState(badge?.threshold ? String(badge.threshold) : "");
  const [errors, setErrors] = useState({});

  function submit(e) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await saveBadgeAction({ id: badge?.id, name, icon, threshold });
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          if (!res?.fieldErrors) toast.error(res?.error ?? "Could not save the badge.");
          return;
        }
        toast.success(badge ? "Badge updated" : "Badge created");
        router.refresh();
        onDone();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-semibold">Badge Icon</p>
        <IconPicker
          value={icon}
          onChange={setIcon}
          options={BADGE_COLLECTION.map((b) => b.id)}
          render={(value, className) => <BadgeIcon icon={value} className={className} />}
          hint="A square PNG, JPG or WebP, at least 128 × 128."
          error={errors.icon}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="badge-name" className="text-sm font-semibold">
          Badge Name
        </Label>
        <Input id="badge-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={BADGE_NAME_MAX} placeholder="e.g. Bronze" aria-invalid={Boolean(errors.name)} className="h-12 text-base md:text-base" />
        {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="badge-points" className="text-sm font-semibold">
          Points needed ({pointName})
        </Label>
        <Input id="badge-points" type="number" inputMode="numeric" min={1} value={threshold} onChange={(e) => setThreshold(e.target.value)} placeholder="e.g. 100" aria-invalid={Boolean(errors.threshold)} className="h-12 text-base md:text-base" />
        {errors.threshold && <p className="text-xs text-destructive">{errors.threshold}</p>}
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={pending || !name.trim() || !threshold.trim()} className={big}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

export function BadgeList({ badges, pointName }) {
  const { run } = useRunner();
  const [editing, setEditing] = useState(null); // { badge } while the window is open
  const create = (
    <Button type="button" size="lg" onClick={() => setEditing({ badge: null })} className={big}>
      <Plus aria-hidden /> Create Badge
    </Button>
  );

  return (
    <section className="rounded-2xl border border-border bg-background p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Badges</h1>
        {badges.length > 0 && create}
      </div>
      {badges.length === 0 ? (
        <EmptyState icon={Award} title="No badges yet" description="Create badges such as Bronze, Silver and Gold to reward your students." action={create} className="mt-5 border-0 bg-surface" />
      ) : (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((b) => (
            <li key={b.id} className="relative flex flex-col items-center rounded-2xl border border-border px-4 py-6 text-center">
              <DropdownMenu>
                <DropdownMenuTrigger aria-label={`Options for ${b.name}`} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
                  <MoreHorizontal className="h-5 w-5" aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onClick={() => setEditing({ badge: b })}>
                    <Pencil aria-hidden /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={async () => (await askConfirm({ title: "Delete badge", message: `Are you sure you want to delete the badge "${b.name}"? Students who earned it lose it.` })) && run(() => deleteBadgeAction(b.id), { success: "Badge deleted" })}
                  >
                    <Trash2 aria-hidden /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <BadgeIcon icon={b.icon} className="h-28 w-28" />
              <p className="mt-4 break-words text-lg font-semibold">{b.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">At {b.threshold.toLocaleString("en-IN")} {pointName}</p>
              <p className="text-xs text-muted-foreground">
                {b._count.awards} {b._count.awards === 1 ? "student has it" : "students have it"}
              </p>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        {/* Wider than the standard window, and no outline: only a soft shadow sets it apart. */}
        <DialogContent className="max-h-[90vh] gap-5 overflow-y-auto p-8 ring-0" style={{ maxWidth: "min(37rem, calc(100% - 2rem))", boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)" }}>
          <DialogTitle className="text-xl font-semibold">{editing?.badge ? "Edit Badge" : "Create Badge"}</DialogTitle>
          <DialogDescription className="sr-only">Choose an icon and a name for the badge.</DialogDescription>
          {editing && <BadgeForm key={editing.badge?.id ?? "new"} badge={editing.badge} pointName={pointName} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}
