"use client";

import { useId, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BookOpen, GripVertical, ImagePlus, X } from "lucide-react";
import { toast } from "@/components/toast";
import { saveStorefront } from "@/app/dashboard/settings/actions";
import { Field, inputClass } from "@/components/form-field";
import { SectionsEditor } from "@/components/storefront/sections-editor";
import { StorefrontPreview } from "@/components/storefront/storefront-preview";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatInr } from "@/lib/money";
import { SOCIAL_SITES } from "@/lib/storefront";
import { cn } from "@/lib/utils";

// The full-page storefront editor, laid out like the offer and certificate editors: a top bar with
// Close and Save, tabs on the left and a live preview on the right.

const TABS = [
  { id: "profile", label: "Banner & tagline" },
  { id: "sections", label: "Sections" },
  { id: "links", label: "Social links" },
];

// One offer in the list: a grip to drag it by, its picture and name, and the switch that shows or hides it.
function OfferRow({ offer, on, onToggle }) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: offer.id });
  const published = offer.status === "PUBLISHED";
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex items-center gap-3 rounded-xl bg-background p-3 shadow-[0_1px_6px_rgba(0,0,0,0.1)] sm:gap-4 sm:p-4", isDragging && "relative z-10 shadow-[0_8px_24px_rgba(0,0,0,0.18)]")}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Move ${offer.title}`}
        className="flex h-9 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-slate-400 outline-none hover:bg-muted hover:text-slate-700 focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
      >
        <GripVertical className="h-5 w-5" aria-hidden />
      </button>
      <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-brand-50 text-brand-600/60">
        {offer.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={offer.coverUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <BookOpen className="h-5 w-5" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate font-medium", !published && "text-muted-foreground")}>{offer.title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {offer.type === "FREE" ? "Free" : formatInr(offer.priceInr)}
          {!published && " · Draft. Publish it to show it here."}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`Show ${offer.title} on your storefront`}
        disabled={!published}
        onClick={onToggle}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40",
          on ? "bg-primary" : "bg-slate-300"
        )}
      >
        <span className={cn("absolute top-1 left-1 h-5 w-5 rounded-full bg-white transition-transform", on && "translate-x-5")} />
      </button>
    </li>
  );
}

// The rows as saved, or the one default row (all offers) when none were saved yet.
function savedRows(sections) {
  if (sections.length === 0) return [{ key: "all", kind: "ALL_OFFERS", title: "Offers", visible: true, layout: "CARDS", offerIds: [] }];
  return sections.map((r) => ({ key: r.id, kind: r.kind, title: r.title, visible: r.visible, layout: r.layout, offerIds: r.offerIds }));
}

// What is saved of a row, for comparing and sending (not the editor's own key).
const plain = (rows) => rows.map(({ kind, title, visible, layout, offerIds }) => ({ kind, title, visible, layout, offerIds }));

export function StorefrontForm({ slug, displayName, avatarUrl, coverUrl, tagline, bio, socialLinks, offers, sections }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const saved = socialLinks ?? {};

  const [tab, setTab] = useState("profile");
  const [line, setLine] = useState(tagline ?? "");
  const [links, setLinks] = useState(() => Object.fromEntries(SOCIAL_SITES.map(({ key }) => [key, saved[key] ?? ""])));
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(coverUrl);
  const [removeCover, setRemoveCover] = useState(false);
  const [errors, setErrors] = useState({});
  // The published offers that are listed; a draft cannot be listed until it is published.
  const savedListed = offers.filter((o) => o.status === "PUBLISHED" && o.showOnStorefront).map((o) => o.id);
  const [listed, setListed] = useState(() => new Set(savedListed));
  // All offers, top to bottom, as arranged by dragging.
  const savedOrder = offers.map((o) => o.id);
  const [order, setOrder] = useState(savedOrder);
  const [rows, setRows] = useState(() => savedRows(sections));
  const dndId = useId();
  const sensors = useSensors(
    // A few pixels of movement start a drag, so a plain click on the grip does nothing.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const byId = new Map(offers.map((o) => [o.id, o]));
  const arranged = order.map((id) => byId.get(id)).filter(Boolean);
  const objectUrl = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  const dirty =
    line !== (tagline ?? "") ||
    SOCIAL_SITES.some(({ key }) => links[key] !== (saved[key] ?? "")) ||
    Boolean(file) ||
    removeCover ||
    savedListed.length !== listed.size ||
    savedListed.some((id) => !listed.has(id)) ||
    arranged.some((o, i) => o.id !== savedOrder[i]) ||
    JSON.stringify(plain(rows)) !== JSON.stringify(plain(savedRows(sections)));

  function onDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    setOrder((prev) => arrayMove(prev, prev.indexOf(active.id), prev.indexOf(over.id)));
  }

  // A tab that has a problem after saving shows a dot, so it is easy to find.
  const tabHasError = {
    profile: Boolean(errors.cover || errors.tagline),
    sections: false,
    links: SOCIAL_SITES.some(({ key }) => errors[key]),
  };

  function toggle(id) {
    setListed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function pick(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) {
      setErrors((x) => ({ ...x, cover: "Image must be 2 MB or smaller" }));
      e.target.value = "";
      return;
    }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(f);
    setFile(f);
    setPreview(objectUrl.current);
    setRemoveCover(false);
    setErrors((x) => ({ ...x, cover: undefined }));
  }

  function clearCover() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setFile(null);
    setPreview(null);
    setRemoveCover(true);
    if (fileRef.current) fileRef.current.value = "";
  }

  function onSave() {
    if (rows.some((row) => row.kind === "OFFERS_GROUP" && !row.title.trim())) {
      setTab("sections");
      toast.error("Give every group a name.");
      return;
    }
    setErrors({});
    const fd = new FormData();
    fd.set("tagline", line);
    for (const { key } of SOCIAL_SITES) fd.set(key, links[key]);
    for (const id of listed) fd.append("listed", id);
    for (const id of order) fd.append("order", id);
    fd.set("sections", JSON.stringify(plain(rows)));
    if (file) fd.set("cover", file);
    if (removeCover) fd.set("removeCover", "1");
    startTransition(async () => {
      try {
        const res = await saveStorefront(fd);
        if (res?.fieldErrors) {
          setErrors(res.fieldErrors);
          // Open the first tab that has a problem.
          if (res.fieldErrors.cover || res.fieldErrors.tagline) setTab("profile");
          else if (SOCIAL_SITES.some(({ key }) => res.fieldErrors[key])) setTab("links");
        }
        if (!res?.ok) {
          toast.error(res?.error ?? "Could not save. Please try again.");
          return;
        }
        // Show the cleaned-up addresses (a handle becomes a full link).
        setLinks(Object.fromEntries(SOCIAL_SITES.map(({ key }) => [key, res.links?.[key] ?? ""])));
        toast.success("Storefront saved");
        setFile(null);
        setRemoveCover(false);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  const busy = pending || !hydrated;
  const shownOffers = arranged.filter((o) => o.status === "PUBLISHED" && listed.has(o.id));
  // Inside the default row: which offers are shown, and in what order.
  const allOffersPanel =
    offers.length === 0 ? (
      <p className="rounded-lg bg-muted px-3 py-4 text-center text-sm text-muted-foreground">
        You have no offers yet.{" "}
        <Link href="/dashboard/offers/new" className="font-semibold text-foreground underline">
          Create an offer
        </Link>{" "}
        and it will appear here.
      </p>
    ) : (
      <div>
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            <ul className="space-y-3 p-1">
              {arranged.map((offer) => (
                <OfferRow key={offer.id} offer={offer} on={offer.status === "PUBLISHED" && listed.has(offer.id)} onToggle={() => toggle(offer.id)} />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      </div>
    );

  // The rows as visitors will see them: hidden and empty ones are left out.
  const published = arranged.filter((o) => o.status === "PUBLISHED");
  const previewRows = rows
    .filter((row) => row.visible)
    .map((row) => ({
      id: row.key,
      layout: row.layout,
      title: row.title.trim() || (row.kind === "ALL_OFFERS" ? "Offers" : "Untitled group"),
      offers: row.kind === "ALL_OFFERS" ? shownOffers : row.offerIds.map((id) => published.find((o) => o.id === id)).filter(Boolean),
    }))
    .filter((row) => row.offers.length > 0);
  const linkKeys = SOCIAL_SITES.filter(({ key }) => links[key].trim()).map(({ key }) => key);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background px-4 sm:px-6">
        <Link
          href="/dashboard/storefront"
          aria-label="Close editor"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-muted hover:bg-border"
        >
          <X className="h-5 w-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted-foreground">{displayName}</p>
          <h1 className="truncate text-lg font-semibold leading-tight">Edit storefront</h1>
        </div>
        {dirty && <span className="hidden text-sm text-muted-foreground sm:inline">Unsaved changes</span>}
        <Link href={`/c/${slug}`} target="_blank" className={buttonVariants({ variant: "outline", size: "lg" })}>
          Preview
        </Link>
        <Button size="lg" disabled={busy} onClick={onSave} className="min-w-20">
          {pending ? "Saving…" : "Save"}
        </Button>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:max-w-3xl">
          <div role="tablist" aria-label="Storefront sections" className="mb-6 flex gap-1 rounded-xl bg-surface p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex-1 rounded-lg px-3 py-2 text-sm font-medium transition",
                  tab === t.id ? "bg-slate-800 text-white" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t.label}
                {tabHasError[t.id] && <span aria-label="has a problem" className="ml-1.5 inline-block h-2 w-2 rounded-full bg-destructive align-middle" />}
              </button>
            ))}
          </div>

          {tab === "profile" && (
            <div className="space-y-6">
              <Field
                label="Banner"
                hint="A wide picture works best (about 1600 × 500). JPG, PNG or WebP, up to 2 MB."
                error={errors.cover}
              >
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-border p-3">
                  <div className="flex aspect-[16/5] w-64 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-brand-600 via-brand-500 to-amber-400">
                    {preview && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={preview} alt="Banner preview" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="storefront-cover"
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium transition hover:bg-muted"
                    >
                      <ImagePlus className="h-4 w-4" aria-hidden />
                      {preview ? "Change banner" : "Add banner"}
                    </label>
                    <input ref={fileRef} id="storefront-cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
                    {preview && (
                      <Button type="button" variant="ghost" onClick={clearCover} className="h-10">
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              </Field>

              <Field label="Tagline" htmlFor="storefront-tagline" hint="One line about what you teach." error={errors.tagline}>
                <div className="relative">
                  <input
                    id="storefront-tagline"
                    value={line}
                    onChange={(e) => setLine(e.target.value)}
                    maxLength={90}
                    placeholder="Learn photography the practical way"
                    aria-invalid={Boolean(errors.tagline)}
                    className={cn(inputClass, "pr-20")}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{line.length} / 90</span>
                </div>
              </Field>

              <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted-foreground">
                Your name, photo and bio come from{" "}
                <Link href="/dashboard/settings/profile" className="font-medium text-foreground underline">
                  Personal information
                </Link>
                .
              </p>
            </div>
          )}

          {tab === "sections" && (
            <SectionsEditor
              sections={rows}
              onChange={setRows}
              offers={published}
              allSummary={offers.length === 0 ? "You have no offers yet" : `${listed.size} of ${offers.length} offers shown`}
              allPanel={allOffersPanel}
            />
          )}

          {tab === "links" && (
            <div className="space-y-6">
              <div>
                <h2 className="font-semibold">Social links</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Shown as small icons under your name. Leave a box empty to hide it. A handle like @yourname is enough.
                </p>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                {SOCIAL_SITES.map(({ key, label, placeholder }) => (
                  <Field key={key} label={label} htmlFor={`storefront-${key}`} error={errors[key]}>
                    <input
                      id={`storefront-${key}`}
                      value={links[key]}
                      onChange={(e) => setLinks((x) => ({ ...x, [key]: e.target.value }))}
                      placeholder={placeholder}
                      maxLength={200}
                      autoComplete="off"
                      aria-invalid={Boolean(errors[key])}
                      className={inputClass}
                    />
                  </Field>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="hidden flex-1 border-l border-border bg-surface px-6 py-8 lg:block" aria-label="Preview">
          <p className="mb-4 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">Live preview</p>
          <div className="sticky top-24">
            <StorefrontPreview
              displayName={displayName}
              avatarUrl={avatarUrl}
              coverUrl={preview}
              tagline={line}
              bio={bio}
              linkKeys={linkKeys}
              sections={previewRows}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
