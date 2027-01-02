"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { RichTextEditor } from "@/components/rich-text-editor";
import { WeeklyHours } from "@/components/bookings/weekly-hours";
import { createPage, updatePage } from "@/app/dashboard/bookings/page-actions";
import { DURATIONS, fromWeek, LOCATIONS, PAGES_PATH, toWeek } from "@/lib/hashcal-meta";

const input = "h-11 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive";
const WORKING_WEEK = [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, startTime: "09:00", endTime: "18:00" }));

function Field({ label, error, hint, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700">
        {label}
        <span className="mt-1.5 block">{children}</span>
      </label>
      {hint && !error && <p className="mt-1.5 text-sm text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function initial(page) {
  return {
    title: page?.title ?? "",
    slug: page?.slug ?? "",
    description: page?.description ?? "",
    redirectUrl: page?.redirectUrl ?? "",
    duration: page?.duration ?? 30,
    locationType: page?.locationType ?? "google_meet",
    locationValue: page?.locationValue ?? "",
    timezone: page?.timezone ?? "Asia/Kolkata",
    bufferTime: page?.bufferTime ?? 0,
    minNotice: page?.minNotice ?? 0,
    maxDays: page?.maxDays ?? 60,
  };
}

const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// New page (no `page`) or changes to one. Questions are added on the edit page.
export function PageForm({ page, zones, hashcalUrl, linkPrefix }) {
  const router = useRouter();
  const [v, setV] = useState(() => initial(page));
  const [week, setWeek] = useState(() => toWeek(page ? page.availability : WORKING_WEEK));
  const [slugTyped, setSlugTyped] = useState(false);
  const [errors, setErrors] = useState({});
  const [pending, startTransition] = useTransition();

  const change = (patch) => {
    setV((x) => ({ ...x, ...patch }));
    setErrors((x) => ({ ...x, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
  };
  const set = (key) => (e) => change({ [key]: e.target.value });
  const needsPlace = v.locationType === "phone" || v.locationType === "in-person";
  const allZones = zones.includes(v.timezone) ? zones : [v.timezone, ...zones];

  function save(e) {
    e.preventDefault();
    const values = { ...v, duration: Number(v.duration), bufferTime: Number(v.bufferTime), minNotice: Number(v.minNotice), maxDays: Number(v.maxDays), availability: fromWeek(week) };
    if (!needsPlace) values.locationValue = "";
    startTransition(async () => {
      const res = await (page ? updatePage(page.id, values, { description: page.description, locationType: page.locationType }) : createPage(values)).catch(() => null);
      if (!res?.ok) {
        setErrors(res?.fieldErrors ?? {});
        toast.error(res?.error ?? "Network problem. Please try again.");
        return;
      }
      toast.success(page ? "Saved" : "Booking page created");
      if (!page) router.push(`${PAGES_PATH}/${res.id}`);
      else router.refresh();
    });
  }

  return (
    <form onSubmit={save} className="space-y-5 rounded-2xl border border-border bg-background p-6">
      <Field label="Title" error={errors.title}>
        <input className={input} value={v.title} aria-invalid={Boolean(errors.title)} onChange={(e) => change({ title: e.target.value, ...(!page && !slugTyped ? { slug: slugify(e.target.value) } : {}) })} />
      </Field>
      {!page && (
        <Field label="Link" error={errors.slug} hint={`${linkPrefix}${v.slug || "your-link"}`}>
          <input
            className={input}
            value={v.slug}
            aria-invalid={Boolean(errors.slug)}
            onChange={(e) => {
              setSlugTyped(true);
              change({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") });
            }}
          />
        </Field>
      )}
      <div>
        <p className="mb-1.5 text-sm font-medium text-slate-700">Description</p>
        <RichTextEditor value={v.description} onChange={(description) => change({ description })} label="Description" trailingNode={false} placeholder="What is this meeting about?" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Length" error={errors.duration}>
          <select className={input} value={v.duration} onChange={set("duration")}>
            {DURATIONS.map((d) => (
              <option key={d} value={d}>
                {d} minutes
              </option>
            ))}
          </select>
        </Field>
        <Field label="Where" error={errors.locationType} hint={v.locationType === "auto" ? "Google Meet or Zoom, as chosen by whoever takes the meeting." : undefined}>
          <select className={input} value={v.locationType} onChange={set("locationType")} aria-invalid={Boolean(errors.locationType)}>
            {LOCATIONS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {errors.locationType && hashcalUrl && (
        <a href={`${hashcalUrl}/settings`} target="_blank" rel="noreferrer" className="inline-block text-sm font-semibold text-brand-700 underline">
          Open HashCal settings
        </a>
      )}
      {needsPlace && (
        <Field label={v.locationType === "phone" ? "Phone number" : "Address"}>
          <input className={input} value={v.locationValue} onChange={set("locationValue")} />
        </Field>
      )}
      <Field label="Time zone">
        <select className={input} value={v.timezone} onChange={set("timezone")}>
          {allZones.map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </Field>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Gap between meetings (minutes)" error={errors.bufferTime}>
          <input type="number" min="0" className={input} value={v.bufferTime} onChange={set("bufferTime")} />
        </Field>
        <Field label="Minimum notice (hours)" error={errors.minNotice}>
          <input type="number" min="0" className={input} value={v.minNotice} onChange={set("minNotice")} />
        </Field>
        <Field label="Book up to (days ahead)" error={errors.maxDays}>
          <input type="number" min="1" className={input} value={v.maxDays} onChange={set("maxDays")} />
        </Field>
      </div>
      <Field label="Send people here after booking (optional)" error={errors.redirectUrl}>
        <input type="url" className={input} value={v.redirectUrl} onChange={set("redirectUrl")} placeholder="https://" />
      </Field>
      <div>
        <p className="mb-1.5 text-sm font-medium text-slate-700">Weekly hours</p>
        <WeeklyHours
          week={week}
          onChange={(next) => {
            setWeek(next);
            setErrors((x) => ({ ...x, availability: undefined }));
          }}
        />
        {errors.availability && (
          <p role="alert" className="mt-1.5 text-sm text-destructive">
            {errors.availability}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" disabled={pending} className="h-11 min-w-36">
        {pending ? "Saving…" : page ? "Save changes" : "Create page"}
      </Button>
    </form>
  );
}
