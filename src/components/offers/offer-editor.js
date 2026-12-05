"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { ArrowDown, ArrowUp, ImageIcon, Plus, X } from "lucide-react";
import { saveOffer, setOfferStatus } from "@/app/dashboard/offers/actions";
import { RichTextEditor } from "@/components/rich-text-editor";
import { OfferPreview } from "@/components/offers/offer-preview";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { rupeesToPaise } from "@/lib/money";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "details", label: "Offer details" },
  { id: "content", label: "Content" },
  { id: "success", label: "After purchase" },
];

const statusVariant = { DRAFT: "secondary", PUBLISHED: "default", ARCHIVED: "outline" };

function Field({ label, htmlFor, required, hint, error, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </label>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-1.5">{children}</div>
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const inputClass =
  "h-11 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive";

export function OfferEditor({ offer, creatorName, creatorSlug, courses }) {
  const router = useRouter();
  const isNew = !offer?.id;
  const [pending, startTransition] = useTransition();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);

  const [tab, setTab] = useState("details");
  const [title, setTitle] = useState(offer?.title ?? "");
  const [description, setDescription] = useState(offer?.description ?? "");
  const [type, setType] = useState(offer?.type ?? "ONE_TIME");
  const [price, setPrice] = useState(offer ? String(offer.priceInr / 100 || "") : "");
  const [hasCompare, setHasCompare] = useState(offer?.compareAtPriceInr != null);
  const [compareAt, setCompareAt] = useState(
    offer?.compareAtPriceInr != null ? String(offer.compareAtPriceInr / 100) : ""
  );
  const [slug, setSlug] = useState(offer?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(!isNew);
  const [successMessage, setSuccessMessage] = useState(offer?.successMessage ?? "");
  // After payment: our receipt page, or straight to the creator's own link (like Razorpay).
  const [afterPay, setAfterPay] = useState(offer?.redirectUrl ? "redirect" : "receipt");
  const [redirectUrl, setRedirectUrl] = useState(offer?.redirectUrl ?? "");
  const [courseIds, setCourseIds] = useState(offer?.courseIds ?? []);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(offer?.coverUrl ?? null);
  const [removeCover, setRemoveCover] = useState(false);
  const [errors, setErrors] = useState({});
  const [blockers, setBlockers] = useState([]);
  const [status, setStatus] = useState(offer?.status ?? "DRAFT");
  const fileRef = useRef(null);
  const objectUrl = useRef(null);

  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  const effectiveSlug = slugEdited ? slug : slugify(title);
  const priceInr = type === "FREE" ? 0 : (rupeesToPaise(price) ?? 0);
  const compareInr = type === "FREE" || !hasCompare ? null : rupeesToPaise(compareAt);
  const courseById = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const available = courses.filter((c) => !courseIds.includes(c.id));

  function onTitle(v) {
    setTitle(v);
    if (!slugEdited) setSlug(slugify(v));
  }

  function pickCover(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrors((x) => ({ ...x, cover: "Image must be 2 MB or smaller" }));
      e.target.value = "";
      return;
    }
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(file);
    setCoverFile(file);
    setCoverPreview(objectUrl.current);
    setRemoveCover(false);
    setErrors((x) => ({ ...x, cover: undefined }));
  }

  function clearCover() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setCoverFile(null);
    setCoverPreview(null);
    setRemoveCover(true);
    if (fileRef.current) fileRef.current.value = "";
  }

  function move(index, delta) {
    setCourseIds((ids) => {
      const next = [...ids];
      const j = index + delta;
      if (j < 0 || j >= next.length) return ids;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  }

  function buildForm() {
    const fd = new FormData();
    fd.set("title", title);
    fd.set("description", description);
    fd.set("type", type);
    fd.set("price", price);
    fd.set("compareAtPrice", hasCompare ? compareAt : "");
    fd.set("slug", effectiveSlug);
    fd.set("slugAuto", slugEdited ? "0" : "1");
    fd.set("successMessage", successMessage);
    fd.set("redirectUrl", afterPay === "redirect" ? redirectUrl : "");
    fd.set("courseIds", JSON.stringify(courseIds));
    if (coverFile) fd.set("cover", coverFile);
    if (removeCover) fd.set("removeCover", "1");
    return fd;
  }

  function onSave() {
    setErrors({});
    setBlockers([]);
    if (afterPay === "redirect" && !redirectUrl.trim()) {
      setErrors({ redirectUrl: "Add the link, or choose Show the receipt" });
      setTab("success");
      return;
    }
    startTransition(async () => {
      try {
        const res = await saveOffer(offer?.id ?? "", buildForm());
        if (res?.fieldErrors) {
          const fe = res.fieldErrors;
          setErrors({ ...fe, price: fe.price ?? fe.priceInr, compareAtPrice: fe.compareAtPrice ?? fe.compareAtPriceInr });
          // Jump to the tab that holds the first problem.
          if (fe.successMessage || fe.redirectUrl) setTab("success");
          else if (fe.courseIds) setTab("content");
          else setTab("details");
        }
        if (!res?.ok) {
          toast.error(res?.error ?? "Could not save. Please try again.");
          return;
        }
        toast.success(isNew ? "Offer created" : "Changes saved");
        setCoverFile(null);
        setRemoveCover(false);
        if (isNew) router.replace(`/dashboard/offers/${res.id}`);
        else router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  function changeStatus(next) {
    setBlockers([]);
    startTransition(async () => {
      try {
        const res = await setOfferStatus(offer.id, next);
        if (!res?.ok) {
          if (res?.blockers) setBlockers(res.blockers);
          toast.error(res?.error ?? "Could not change the status.");
          return;
        }
        setStatus(res.status);
        toast.success(
          next === "PUBLISHED" ? "Offer published" : next === "ARCHIVED" ? "Offer archived" : "Offer moved to drafts"
        );
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  const busy = pending || !hydrated;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background px-4 sm:px-6">
        <Link
          href="/dashboard/offers"
          aria-label="Close editor"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-muted hover:bg-border"
        >
          <X className="h-5 w-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted-foreground">{creatorName}</p>
          <h1 className="truncate text-lg font-semibold leading-tight">
            {isNew ? "Create offer" : title || "Edit offer"}
          </h1>
        </div>
        {!isNew && <Badge variant={statusVariant[status]}>{status.toLowerCase()}</Badge>}
        {!isNew && (
          <Link
            href={`/c/${creatorSlug}/${offer.slug}`}
            target="_blank"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            Preview
          </Link>
        )}
        {!isNew && status === "PUBLISHED" && (
          <Button variant="outline" size="lg" disabled={busy} onClick={() => changeStatus("DRAFT")}>
            Unpublish
          </Button>
        )}
        {!isNew && status === "DRAFT" && (
          <Button variant="outline" size="lg" disabled={busy} onClick={() => changeStatus("PUBLISHED")}>
            Publish
          </Button>
        )}
        {!isNew && status === "ARCHIVED" && (
          <Button variant="outline" size="lg" disabled={busy} onClick={() => changeStatus("DRAFT")}>
            Restore
          </Button>
        )}
        {!isNew && status !== "ARCHIVED" && (
          <Button variant="ghost" size="lg" disabled={busy} onClick={() => changeStatus("ARCHIVED")}>
            Archive
          </Button>
        )}
        <Button size="lg" disabled={busy} onClick={onSave} className="min-w-20">
          {pending ? "Saving…" : "Save"}
        </Button>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:max-w-3xl">
          <div role="tablist" aria-label="Offer sections" className="mb-6 flex gap-1 rounded-xl bg-surface p-1">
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
              </button>
            ))}
          </div>

          {blockers.length > 0 && (
            <div role="alert" className="mb-6 rounded-xl border border-highlight/40 bg-highlight/10 p-4 text-sm">
              <p className="font-medium">Before you can publish:</p>
              <ul className="mt-1 list-disc pl-5">
                {blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          {tab === "details" && (
            <div className="space-y-6">
              <Field label="Offer title" htmlFor="offer-title" required error={errors.title}>
                <div className="relative">
                  <input
                    id="offer-title"
                    value={title}
                    onChange={(e) => onTitle(e.target.value)}
                    maxLength={100}
                    aria-invalid={Boolean(errors.title)}
                    placeholder="e.g. Learn Aquascaping from Scratch"
                    className={cn(inputClass, "pr-16")}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    {title.length} / 100
                  </span>
                </div>
              </Field>

              <Field
                label="Cover image"
                hint="Horizontal image, at least 1280x720. JPG, PNG or WebP, up to 2 MB."
                error={errors.cover}
              >
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-border p-3">
                  <div className="flex aspect-video w-48 items-center justify-center overflow-hidden rounded-lg bg-muted">
                    {coverPreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={coverPreview} alt="Cover preview" className="h-full w-full object-cover" />
                    ) : (
                      <ImageIcon className="h-8 w-8 text-muted-foreground" aria-hidden />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileRef}
                      id="offer-cover"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={pickCover}
                      className="sr-only"
                    />
                    <label htmlFor="offer-cover" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer")}>
                      {coverPreview ? "Change image" : "Upload image"}
                    </label>
                    {coverPreview && (
                      <Button type="button" variant="ghost" size="lg" onClick={clearCover}>
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              </Field>

              <Field label="Description" htmlFor="offer-description" required error={errors.description}>
                <RichTextEditor
                  id="offer-description"
                  value={description}
                  onChange={setDescription}
                  placeholder="Tell buyers what they get"
                  invalid={Boolean(errors.description)}
                />
              </Field>

              <Field label="Offer type">
                <div role="radiogroup" aria-label="Offer type" className="inline-flex gap-1 rounded-xl bg-surface p-1">
                  {[
                    ["ONE_TIME", "One-time"],
                    ["FREE", "Free"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={type === value}
                      onClick={() => setType(value)}
                      className={cn(
                        "rounded-lg px-5 py-2 text-sm font-medium transition",
                        type === value ? "bg-slate-800 text-white" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Field>

              {type === "ONE_TIME" && (
                <div className="space-y-4 rounded-xl border border-border p-4">
                  <h2 className="font-semibold">Pricing</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Currency" htmlFor="offer-currency">
                      <input id="offer-currency" value="INR (₹)" disabled className={cn(inputClass, "bg-muted")} />
                    </Field>
                    <Field label="Price" htmlFor="offer-price" required error={errors.price}>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
                        <input
                          id="offer-price"
                          inputMode="decimal"
                          value={price}
                          onChange={(e) => setPrice(e.target.value)}
                          aria-invalid={Boolean(errors.price)}
                          placeholder="Enter amount"
                          className={cn(inputClass, "pl-7")}
                        />
                      </div>
                    </Field>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={hasCompare}
                      onChange={(e) => setHasCompare(e.target.checked)}
                      className="h-4 w-4 accent-brand-600"
                    />
                    Show a higher original price, struck through
                  </label>
                  {hasCompare && (
                    <Field label="Original price" htmlFor="offer-compare" error={errors.compareAtPrice}>
                      <div className="relative max-w-xs">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
                        <input
                          id="offer-compare"
                          inputMode="decimal"
                          value={compareAt}
                          onChange={(e) => setCompareAt(e.target.value)}
                          aria-invalid={Boolean(errors.compareAtPrice)}
                          placeholder="Enter amount"
                          className={cn(inputClass, "pl-7")}
                        />
                      </div>
                    </Field>
                  )}
                </div>
              )}

              <Field
                label="Offer link"
                htmlFor="offer-slug"
                hint={`/c/${creatorSlug}/${effectiveSlug || "your-offer"}`}
                error={errors.slug}
              >
                <input
                  id="offer-slug"
                  value={effectiveSlug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(e.target.value.toLowerCase());
                  }}
                  maxLength={30}
                  aria-invalid={Boolean(errors.slug)}
                  className={inputClass}
                />
              </Field>
            </div>
          )}

          {tab === "content" && (
            <div className="space-y-6">
              <div>
                <h2 className="font-semibold">Courses in this offer</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Buyers get access to every course listed here. Leave it empty to sell something else (a call, a service, a
                  donation): the offer then works as a payment page.
                </p>
              </div>

              {courseIds.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-8 text-center text-sm text-muted-foreground">
                  No courses. This offer is a payment page: buyers pay and get a receipt.
                </p>
              ) : (
                <ol className="divide-y divide-border rounded-xl border border-border">
                  {courseIds.map((id, i) => {
                    const c = courseById.get(id);
                    return (
                      <li key={id} className="flex items-center gap-3 px-4 py-3">
                        <span className="min-w-0 flex-1 truncate font-medium">{c?.title ?? "Unknown course"}</span>
                        {c && <Badge variant={statusVariant[c.status]}>{c.status.toLowerCase()}</Badge>}
                        <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                          <ArrowUp aria-hidden />
                        </Button>
                        <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === courseIds.length - 1} onClick={() => move(i, 1)}>
                          <ArrowDown aria-hidden />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${c?.title ?? "course"}`}
                          onClick={() => setCourseIds((ids2) => ids2.filter((x) => x !== id))}
                        >
                          <X aria-hidden />
                        </Button>
                      </li>
                    );
                  })}
                </ol>
              )}

              {courses.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  You have no courses yet. Create a course, link it to this offer, and it will show up here.
                </p>
              ) : available.length > 0 ? (
                <Field label="Add a course" htmlFor="offer-add-course">
                  <div className="flex gap-2">
                    <select
                      id="offer-add-course"
                      defaultValue=""
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v) setCourseIds((ids) => [...ids, v]);
                        e.target.value = "";
                      }}
                      className={cn(inputClass, "flex-1")}
                    >
                      <option value="">Choose a course…</option>
                      {available.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title} ({c.status.toLowerCase()})
                        </option>
                      ))}
                    </select>
                    <span className="hidden items-center text-muted-foreground sm:flex">
                      <Plus className="h-4 w-4" aria-hidden />
                    </span>
                  </div>
                </Field>
              ) : null}
              {errors.courseIds && <p role="alert" className="text-sm text-destructive">{errors.courseIds}</p>}
            </div>
          )}

          {tab === "success" && (
            <div className="space-y-6">
              <fieldset>
                <legend className="text-sm font-medium">After payment</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {[
                    { value: "receipt", title: "Show the receipt", text: "Our confirmation page, with your message below." },
                    { value: "redirect", title: "Send them to a link", text: "Straight to your own page, like a thank-you page or a WhatsApp group." },
                  ].map((o) => (
                    <label key={o.value} className="flex cursor-pointer gap-3 rounded-xl border border-border p-4 hover:bg-muted has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                      <input type="radio" name="offer-after-pay" value={o.value} checked={afterPay === o.value} onChange={() => setAfterPay(o.value)} className="mt-1 size-4 accent-brand-600" />
                      <span>
                        <span className="block text-sm font-semibold">{o.title}</span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">{o.text}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {afterPay === "redirect" && (
                <Field
                  label="Link"
                  htmlFor="offer-redirect"
                  required
                  hint="We add status, order_id and payment_id to the address, so your page can tell who paid. The buyer still gets the receipt by email."
                  error={errors.redirectUrl}
                >
                  <input
                    id="offer-redirect"
                    type="url"
                    inputMode="url"
                    value={redirectUrl}
                    onChange={(e) => setRedirectUrl(e.target.value)}
                    maxLength={500}
                    placeholder="https://example.com/thank-you"
                    aria-invalid={Boolean(errors.redirectUrl)}
                    className="h-11 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
                  />
                </Field>
              )}
              <Field
                label="Success message"
                htmlFor="offer-success"
                hint={afterPay === "redirect" ? "Not shown while buyers are sent to your link. Optional." : "Shown on the receipt page after a purchase. Optional."}
                error={errors.successMessage}
              >
                <textarea
                  id="offer-success"
                  value={successMessage}
                  onChange={(e) => setSuccessMessage(e.target.value)}
                  maxLength={500}
                  rows={5}
                  aria-invalid={Boolean(errors.successMessage)}
                  placeholder="Thank you for joining! Your lessons are ready."
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50"
                />
                <p className="mt-1 text-right text-xs text-muted-foreground">{successMessage.length} / 500</p>
              </Field>
            </div>
          )}
        </div>

        <aside className="hidden flex-1 border-l border-border bg-surface px-6 py-8 lg:block" aria-label="Preview">
          <p className="mb-4 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Live preview
          </p>
          <div className="sticky top-24">
            <OfferPreview
              creatorName={creatorName}
              title={title}
              coverUrl={coverPreview}
              descriptionHtml={description}
              type={type}
              priceInr={priceInr}
              compareAtPriceInr={compareInr}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
