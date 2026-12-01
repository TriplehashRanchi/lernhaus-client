"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { savePointSettings } from "@/app/dashboard/gamification/actions";
import { IconPicker } from "@/components/gamification/icon-picker";
import { PointIcon } from "@/components/gamification/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { POINT_ACTIONS, POINT_ICONS, POINT_NAME_MAX } from "@/lib/gamification-meta";
import { cn } from "@/lib/utils";

const box = "h-12 rounded-lg bg-background px-4 text-base md:text-base";

export function PointsForm({ settings }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState(() => ({
    pointName: settings.pointName,
    pointIcon: settings.pointIcon,
    ...Object.fromEntries(POINT_ACTIONS.map((a) => [a.field, String(settings[a.field])])),
  }));
  const [saved, setSaved] = useState(() => JSON.stringify(values));
  const [errors, setErrors] = useState({});
  const set = (key, value) => setValues((v) => ({ ...v, [key]: value }));
  const dirty = saved !== JSON.stringify(values);

  function submit(e) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await savePointSettings(values);
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          toast.error(res?.error ?? "Could not save.");
          return;
        }
        setErrors({});
        setSaved(JSON.stringify(values));
        toast.success("Points saved");
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-4 pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">Points System</h1>
        <Link href="/dashboard/gamification/settings" className={cn(buttonVariants({ variant: "outline" }), "h-11 px-5 text-sm font-semibold")}>
          Go to Settings
        </Link>
      </div>

      <div className="space-y-6 px-6 pb-6">
        <div className="space-y-2">
          <p className="text-sm font-semibold">Point Icon</p>
          <IconPicker
            value={values.pointIcon}
            onChange={(icon) => set("pointIcon", icon)}
            options={POINT_ICONS}
            render={(icon, className) => <PointIcon icon={icon} className={className} />}
            hint="A square PNG, JPG or WebP works best."
            error={errors.pointIcon}
          />
        </div>
        <div className="max-w-sm space-y-2">
          <label htmlFor="point-name" className="text-sm font-semibold">
            Point Name
          </label>
          <div className="relative">
            <Input id="point-name" value={values.pointName} onChange={(e) => set("pointName", e.target.value)} maxLength={POINT_NAME_MAX} placeholder="e.g. XP" aria-invalid={Boolean(errors.pointName)} className={cn(box, "pr-16")} />
            <span aria-hidden className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              {values.pointName.length} / {POINT_NAME_MAX}
            </span>
          </div>
          {errors.pointName && <p className="text-sm text-destructive">{errors.pointName}</p>}
        </div>
      </div>

      <div className="border-t border-border px-6 py-5">
        <h2 className="text-lg font-semibold">Assign Points</h2>
        <p className="mt-1 text-sm text-muted-foreground">Students earn these in courses where gamification is on. A new value applies to what they do from now on.</p>
        <ul className="mt-3 divide-y divide-border">
          {POINT_ACTIONS.map((a) => (
            <li key={a.field} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <label htmlFor={a.field}>
                <span className="block text-[15px] font-medium">{a.label}</span>
                <span className="block text-sm text-muted-foreground">{a.help}</span>
              </label>
              <div className="w-full sm:w-72">
                <Input id={a.field} type="number" inputMode="numeric" min={0} value={values[a.field]} onChange={(e) => set(a.field, e.target.value)} aria-invalid={Boolean(errors[a.field])} className={box} />
                {errors[a.field] && <p className="mt-1 text-sm text-destructive">{errors[a.field]}</p>}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-end">
          <Button type="submit" size="lg" disabled={pending || !dirty} className="h-11 px-5 text-sm font-semibold">
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}
