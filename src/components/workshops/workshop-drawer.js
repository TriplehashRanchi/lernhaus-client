"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog as DrawerPrimitive } from "@base-ui/react/dialog";
import {
  CalendarDays,
  ChevronDown,
  Clock,
  Globe,
  ImageIcon,
  Layers,
  Link2,
  Plus,
  Repeat,
  Tag,
  Timer,
  Type,
  Unlink,
  Upload,
  Video,
  X,
} from "lucide-react";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { saveWorkshop } from "@/app/dashboard/workshops/actions";
import { DEFAULT_TZ, MAX_SESSIONS, PLATFORMS, TIMEZONES, timezoneLabel } from "@/lib/workshop-meta";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const input =
  "h-14 w-full rounded-xl border border-border bg-background px-4 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive";
const grey = "h-14 rounded-xl border-0 bg-slate-100 px-4 text-base font-medium outline-none focus:ring-3 focus:ring-ring/50 aria-invalid:ring-2 aria-invalid:ring-destructive";

function today(tz) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function blank() {
  const tz = DEFAULT_TZ;
  return {
    title: "",
    description: "",
    platform: "CUSTOM",
    meetingUrl: "",
    waitingRoom: false,
    autoRecording: false,
    timezone: tz,
    date: today(tz),
    time: "",
    hours: "1",
    minutes: "0",
    recurrence: { on: false, frequency: "WEEKLY", interval: "1", weekdays: [], count: "4" },
    offerIds: [],
    excludedOfferIds: [],
    upsellOfferId: "",
  };
}

function fromWorkshop(w) {
  const r = w.recurrence;
  return {
    id: w.id,
    title: w.title,
    description: w.description,
    platform: w.platform,
    meetingUrl: w.platform === "CUSTOM" ? w.meetingUrl : "",
    waitingRoom: w.waitingRoom,
    autoRecording: w.autoRecording,
    timezone: w.timezone,
    date: w.date,
    time: w.time,
    hours: String(Math.floor(w.durationMin / 60)),
    minutes: String(w.durationMin % 60),
    recurrence: r
      ? { on: true, frequency: r.frequency, interval: String(r.interval), weekdays: r.weekdays, count: String(r.count) }
      : { on: false, frequency: "WEEKLY", interval: "1", weekdays: [], count: "4" },
    offerIds: w.offerIds,
    excludedOfferIds: w.excludedOfferIds,
    upsellOfferId: w.upsellOfferId ?? "",
  };
}

// A dropdown that matches the text boxes: no browser arrow, our own chevron with room around it.
function Select({ className, wrap, children, ...props }) {
  return (
    <div className={cn("relative", wrap ?? "w-full")}>
      <select {...props} className={cn(className, "w-full cursor-pointer appearance-none pr-11")}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
    </div>
  );
}

function Row({ icon: Icon, children, className }) {
  return (
    <div className={cn("flex gap-4", className)}>
      <Icon className="mt-4 h-6 w-6 shrink-0 text-slate-700" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function FieldError({ children }) {
  return children ? (
    <p role="alert" className="mt-1.5 text-sm text-destructive">
      {children}
    </p>
  ) : null;
}

function Switch({ label, hint, checked, onChange, disabled }) {
  return (
    <label className={cn("flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-5 py-3.5", disabled ? "opacity-60" : "cursor-pointer")}>
      <span>
        <span className="block text-[15px] font-medium">{label}</span>
        {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-brand-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
      />
    </label>
  );
}

// Chips for chosen offers plus a list to add more, as in the Coupons drawer.
function OfferPicker({ placeholder, offers, chosen, onChange, invalid }) {
  const [open, setOpen] = useState(false);
  const byId = new Map(offers.map((o) => [o.id, o]));
  const rest = offers.filter((o) => !chosen.includes(o.id));
  return (
    <div>
      <div className={cn("flex min-h-14 flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-2.5", invalid && "border-destructive")}>
        {chosen.map((id) => (
          <span key={id} className="inline-flex items-center gap-2 rounded-lg bg-slate-100 py-1.5 pl-3 pr-2 text-[15px] font-medium">
            <span className="max-w-[16rem] truncate">{byId.get(id)?.title ?? "Offer"}</span>
            <button
              type="button"
              aria-label={`Remove ${byId.get(id)?.title ?? "offer"}`}
              onClick={() => onChange(chosen.filter((x) => x !== id))}
              className="rounded p-0.5 text-slate-500 hover:bg-slate-200/60 hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </span>
        ))}
        <button type="button" onClick={() => setOpen((o) => !o)} className={cn("inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[15px]", chosen.length ? "font-medium text-brand-700 hover:bg-muted" : "text-slate-500")}>
          {chosen.length ? (
            <>
              <Plus className="h-4 w-4" aria-hidden /> Add offer
            </>
          ) : (
            placeholder
          )}
        </button>
      </div>
      {open && (
        <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-border bg-background p-1.5 shadow-sm">
          {rest.length === 0 ? (
            <p className="px-3 py-2.5 text-sm text-muted-foreground">{offers.length ? "Every offer is chosen." : "You have no offers yet. Create one under Offers first."}</p>
          ) : (
            rest.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  onChange([...chosen, o.id]);
                  if (rest.length === 1) setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] hover:bg-muted"
              >
                <span className="truncate">
                  {o.title}
                  {o.draft && <span className="ml-2 text-xs text-amber-700">Draft</span>}
                </span>
                <span className="shrink-0 text-sm text-muted-foreground">{o.price}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// "Create Workshop" / "Edit Workshop": slides in from the right, like the Coupons drawer.
export function WorkshopDrawer({ open, workshop, offers, zoomReady, creator, onClose }) {
  return (
    <DrawerPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerPrimitive.Portal>
        <DrawerPrimitive.Backdrop className="drawer-backdrop fixed inset-0 z-50 bg-black/40" />
        <DrawerPrimitive.Popup className="drawer-panel fixed inset-y-0 right-0 z-50 flex flex-col bg-background shadow-2xl outline-none" style={{ width: "min(52rem, 100%)" }}>
          {open && <Form key={workshop?.id ?? "new"} workshop={workshop} offers={offers} zoomReady={zoomReady} creator={creator} onClose={onClose} />}
        </DrawerPrimitive.Popup>
      </DrawerPrimitive.Portal>
    </DrawerPrimitive.Root>
  );
}

function Form({ workshop, offers, zoomReady, creator, onClose }) {
  const router = useRouter();
  const [v, setV] = useState(() => (workshop ? fromWorkshop(workshop) : blank()));
  const [errors, setErrors] = useState({});
  const [pending, startTransition] = useTransition();
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState(workshop?.thumbnailUrl ?? null);
  const [removeThumb, setRemoveThumb] = useState(false);
  const objectUrl = useRef(null);
  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  const set = (patch, ...clear) => {
    setV((x) => ({ ...x, ...patch }));
    if (clear.length) setErrors((e) => ({ ...e, ...Object.fromEntries(clear.map((k) => [k, undefined])) }));
  };
  const setRec = (patch) => set({ recurrence: { ...v.recurrence, ...patch } }, "recurrence");

  const zoom = v.platform !== "CUSTOM";
  const browserTz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);
  const zones = TIMEZONES.includes(v.timezone) ? TIMEZONES : [v.timezone, ...TIMEZONES];

  function pickThumb(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setErrors((x) => ({ ...x, thumbnail: "Image must be 2 MB or smaller" }));
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(file);
    setThumbFile(file);
    setThumbPreview(objectUrl.current);
    setRemoveThumb(false);
    setErrors((x) => ({ ...x, thumbnail: undefined }));
  }

  function submit(e) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("data", JSON.stringify(v));
    if (thumbFile) fd.set("thumbnail", thumbFile);
    if (removeThumb) fd.set("removeThumbnail", "1");
    startTransition(async () => {
      try {
        const res = await saveWorkshop(fd);
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          toast.error(res?.error ?? "Could not save the workshop.");
          return;
        }
        toast.success(workshop ? "Workshop updated" : "Workshop scheduled");
        onClose();
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-4 border-b border-border px-6 py-5 sm:px-8">
        <DrawerPrimitive.Close type="button" aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200/60">
          <X className="h-5 w-5" aria-hidden />
        </DrawerPrimitive.Close>
        {creator?.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={creator.avatarUrl} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <Video className="h-6 w-6" aria-hidden />
          </span>
        )}
        <div className="min-w-0">
          {creator?.name && (
            <p className="truncate text-sm text-muted-foreground">
              {creator.name} <span className="text-slate-400">- Host</span>
            </p>
          )}
          <DrawerPrimitive.Title className="text-2xl font-semibold tracking-tight">{workshop ? "Edit Workshop" : "Create Workshop"}</DrawerPrimitive.Title>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-7 sm:px-8">
        {/* title */}
        <Row icon={Type}>
          <div className="relative">
            <label htmlFor="w-title" className="sr-only">
              Title
            </label>
            <input
              id="w-title"
              value={v.title}
              onChange={(e) => set({ title: e.target.value.slice(0, 100) }, "title")}
              placeholder="Add title"
              maxLength={100}
              aria-invalid={Boolean(errors.title)}
              className={cn(input, "pr-20")}
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm tabular-nums text-muted-foreground">{v.title.length} / 100</span>
          </div>
          <FieldError>{errors.title}</FieldError>
        </Row>

        {/* thumbnail */}
        <Row icon={ImageIcon}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xs pt-3">
              <p className="text-lg font-semibold">Thumbnail</p>
              <p className="mt-1 text-sm text-muted-foreground">Images should be horizontal. Recommended size is 1280x720px</p>
              {thumbPreview && (
                <button
                  type="button"
                  onClick={() => {
                    setThumbFile(null);
                    setThumbPreview(null);
                    setRemoveThumb(true);
                  }}
                  className="mt-2 text-sm font-medium text-destructive hover:underline"
                >
                  Remove image
                </button>
              )}
            </div>
            <label
              htmlFor="w-thumb"
              className={cn(
                "group relative flex aspect-video w-60 cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl text-center transition",
                thumbPreview ? "border border-border" : "border-2 border-dashed border-slate-200 bg-slate-50/70 hover:border-brand-300 hover:bg-brand-50/40",
                errors.thumbnail && "border-destructive"
              )}
            >
              {thumbPreview ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbPreview} alt="Thumbnail preview" className="h-full w-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center gap-2 bg-black/45 text-sm font-medium text-white opacity-0 transition group-hover:opacity-100">
                    <Upload className="h-4 w-4" aria-hidden /> Change image
                  </span>
                </>
              ) : (
                <>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm ring-1 ring-slate-200 group-hover:text-brand-600">
                    <Upload className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-[15px] font-medium text-slate-700">Upload image</span>
                  <span className="text-xs text-muted-foreground">JPG, PNG or WebP · up to 2 MB</span>
                </>
              )}
            </label>
            <input id="w-thumb" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={pickThumb} />
          </div>
          <FieldError>{errors.thumbnail}</FieldError>
        </Row>

        {/* platform */}
        <Row icon={Video}>
          <label htmlFor="w-platform" className="sr-only">
            Meeting platform
          </label>
          <Select id="w-platform" value={v.platform} onChange={(e) => set({ platform: e.target.value }, "platform", "meetingUrl")} aria-invalid={Boolean(errors.platform)} className={input}>
            {PLATFORMS.map((p) => (
              <option key={p.value} value={p.value} disabled={p.zoom && !zoomReady}>
                {p.label}
                {p.zoom && !zoomReady ? " - connect your Zoom first" : ""}
              </option>
            ))}
          </Select>
          {!zoomReady && (
            <p className="mt-1.5 text-sm text-muted-foreground">
              To use in-built Zoom,{" "}
              <a href="/dashboard/settings/zoom" className="font-medium text-brand-700 hover:underline">
                connect your Zoom account
              </a>
              . Until then, paste a Google Meet, Zoom or Teams link.
            </p>
          )}
          <FieldError>{errors.platform}</FieldError>

          {zoom ? (
            <div className="mt-4 space-y-3">
              {v.platform === "ZOOM_MEETING" && <Switch label="Enable waiting room" checked={v.waitingRoom} onChange={(waitingRoom) => set({ waitingRoom })} />}
              <Switch label="Enable automatic recording" hint="Recorded to the Zoom cloud." checked={v.autoRecording} onChange={(autoRecording) => set({ autoRecording })} />
            </div>
          ) : (
            <div className="mt-4">
              <label htmlFor="w-url" className="sr-only">
                Meeting link
              </label>
              <input
                id="w-url"
                value={v.meetingUrl}
                onChange={(e) => set({ meetingUrl: e.target.value }, "meetingUrl")}
                placeholder="Paste meeting link (https://meet.google.com/...)"
                inputMode="url"
                aria-invalid={Boolean(errors.meetingUrl)}
                className={input}
              />
              <FieldError>{errors.meetingUrl}</FieldError>
            </div>
          )}
        </Row>

        {/* time zone */}
        <Row icon={Globe}>
          <label htmlFor="w-tz" className="mb-2 block text-[15px] font-medium">
            <span className="text-destructive">*</span> Select timezone for selecting the slots below:
          </label>
          <Select id="w-tz" value={v.timezone} onChange={(e) => set({ timezone: e.target.value }, "timezone")} aria-invalid={Boolean(errors.timezone)} className={input}>
            {zones.map((tz) => (
              <option key={tz} value={tz}>
                {timezoneLabel(tz)}
              </option>
            ))}
          </Select>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Your current timezone is <span className="font-semibold">{timezoneLabel(browserTz)}</span>
          </p>
          <FieldError>{errors.timezone}</FieldError>
        </Row>

        {/* date and start time */}
        <Row icon={CalendarDays}>
          <div className="flex flex-wrap gap-3">
            <label htmlFor="w-date" className="sr-only">
              Date
            </label>
            <input id="w-date" type="date" value={v.date} onChange={(e) => set({ date: e.target.value }, "date", "time")} aria-invalid={Boolean(errors.date)} className={cn(grey, "min-w-48")} />
            <label htmlFor="w-time" className="sr-only">
              Start time
            </label>
            <input id="w-time" type="time" value={v.time} onChange={(e) => set({ time: e.target.value }, "time")} aria-invalid={Boolean(errors.time)} className={cn(grey, "min-w-40")} />
          </div>
          <FieldError>{errors.date || errors.time}</FieldError>
        </Row>

        {/* duration */}
        <Row icon={Timer}>
          <div className="flex items-center gap-3">
            <label htmlFor="w-hours" className="sr-only">
              Hours
            </label>
            <Select id="w-hours" value={v.hours} onChange={(e) => set({ hours: e.target.value }, "duration")} className={grey} wrap="w-24">
              {Array.from({ length: 13 }, (_, i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </Select>
            <span>hr</span>
            <label htmlFor="w-mins" className="sr-only">
              Minutes
            </label>
            <Select id="w-mins" value={v.minutes} onChange={(e) => set({ minutes: e.target.value }, "duration")} className={grey} wrap="ml-3 w-24">
              {[0, 15, 30, 45].map((m) => (
                <option key={m} value={m}>
                  {String(m).padStart(2, "0")}
                </option>
              ))}
            </Select>
            <span>min</span>
          </div>
          <FieldError>{errors.duration}</FieldError>
        </Row>

        {/* recurring */}
        <Row icon={Repeat}>
          <Switch label="Recurring workshop" checked={v.recurrence.on} onChange={(on) => setRec({ on })} />
          {v.recurrence.on && (
            <div className="mt-3 space-y-4 rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center gap-3 text-[15px]">
                <span>Repeat</span>
                <label htmlFor="w-freq" className="sr-only">
                  How often
                </label>
                <Select id="w-freq" value={v.recurrence.frequency} onChange={(e) => setRec({ frequency: e.target.value })} className={cn(grey, "h-11")} wrap="w-36">
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                </Select>
                <span>every</span>
                <label htmlFor="w-interval" className="sr-only">
                  Interval
                </label>
                <Select id="w-interval" value={v.recurrence.interval} onChange={(e) => setRec({ interval: e.target.value })} className={cn(grey, "h-11")} wrap="w-24">
                  {Array.from({ length: v.recurrence.frequency === "DAILY" ? 30 : 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </Select>
                <span>{v.recurrence.frequency === "DAILY" ? "day(s)" : "week(s)"}</span>
              </div>
              {v.recurrence.frequency === "WEEKLY" && (
                <div role="group" aria-label="Days of the week" className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((name, i) => {
                    const on = v.recurrence.weekdays.includes(i);
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setRec({ weekdays: on ? v.recurrence.weekdays.filter((d) => d !== i) : [...v.recurrence.weekdays, i] })}
                        className={cn("h-10 w-14 rounded-lg border text-sm font-medium", on ? "border-brand-600 bg-brand-50 text-brand-700" : "border-border hover:bg-muted")}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3 text-[15px]">
                <label htmlFor="w-count">Number of sessions</label>
                <input
                  id="w-count"
                  inputMode="numeric"
                  value={v.recurrence.count}
                  onChange={(e) => setRec({ count: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                  className={cn(grey, "h-11 w-24")}
                />
                <span className="text-sm text-muted-foreground">up to {MAX_SESSIONS}</span>
              </div>
            </div>
          )}
          <FieldError>{errors.recurrence}</FieldError>
        </Row>

        {/* linked offers */}
        <Row icon={Link2}>
          <OfferPicker
            placeholder="Link service here"
            offers={offers.filter((o) => !v.excludedOfferIds.includes(o.id))}
            chosen={v.offerIds}
            onChange={(offerIds) => set({ offerIds }, "offers")}
            invalid={Boolean(errors.offers)}
          />
          <p className="mt-1.5 text-sm text-muted-foreground">Buyers of these offers see this workshop and can join it.</p>
          <FieldError>{errors.offers}</FieldError>
        </Row>

        {/* excluded offers */}
        <Row icon={Unlink}>
          <OfferPicker
            placeholder="Exclude common customers from other services (optional)"
            offers={offers.filter((o) => !v.offerIds.includes(o.id))}
            chosen={v.excludedOfferIds}
            onChange={(excludedOfferIds) => set({ excludedOfferIds })}
          />
          <p className="mt-1.5 text-sm text-muted-foreground">Someone who also bought one of these offers will not see this workshop.</p>
        </Row>

        {/* upsell */}
        <Row icon={Tag}>
          <label htmlFor="w-upsell" className="sr-only">
            Service you want to upsell in this session
          </label>
          <Select id="w-upsell" value={v.upsellOfferId} onChange={(e) => set({ upsellOfferId: e.target.value })} className={cn(input, !v.upsellOfferId && "text-slate-500")}>
            <option value="">Service you want to upsell in this session (optional)</option>
            {offers.map((o) => (
              <option key={o.id} value={o.id} className="text-foreground">
                {o.title} · {o.price}
              </option>
            ))}
          </Select>
          <p className="mt-1.5 text-sm text-muted-foreground">Shown to attendees on the workshop, with a link to buy it.</p>
        </Row>

        {/* description */}
        <Row icon={Layers}>
          <label htmlFor="w-desc" className="sr-only">
            Description
          </label>
          <textarea
            id="w-desc"
            value={v.description}
            onChange={(e) => set({ description: e.target.value.slice(0, 5000) })}
            placeholder="Add description (optional)"
            rows={4}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
          />
        </Row>
      </div>

      <div className="flex items-center gap-3 border-t border-border px-6 py-5 sm:px-8">
        <Button type="submit" size="lg" disabled={pending} className="h-12 min-w-32 px-7 text-base">
          {pending ? "Saving…" : workshop ? "Save changes" : "Continue"}
        </Button>
        <Clock className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden />
        <span className="text-sm text-muted-foreground">Times are in {v.timezone.replace(/_/g, " ")}</span>
      </div>
    </form>
  );
}
