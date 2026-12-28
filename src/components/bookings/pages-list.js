"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, Copy, Pencil, Trash2 } from "lucide-react";
import { toast } from "@/components/toast";
import { askConfirm } from "@/components/confirm";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { deletePage, setPageActive } from "@/app/dashboard/bookings/page-actions";
import { LOCATIONS, PAGES_PATH } from "@/lib/hashcal-meta";

export function PagesList({ pages }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run(action, done) {
    startTransition(async () => {
      const res = await action().catch(() => null);
      if (!res?.ok) return toast.error(res?.error ?? "Network problem. Please try again.");
      toast.success(done);
      router.refresh();
    });
  }

  async function remove(page) {
    const yes = await askConfirm({ title: `Delete “${page.title}”?`, message: "This also deletes this page's bookings in HashCal. Pages with payments are archived instead." });
    if (yes) run(() => deletePage(page.id), "Booking page deleted");
  }

  async function copy(link) {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  if (!pages.length) return <EmptyState icon={CalendarPlus} title="No booking pages yet" description="Make one, share its link, and people can book time with you." />;

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background">
      {pages.map((page) => (
        <li key={page.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div className="min-w-0 space-y-1">
            <p className="break-words font-semibold">{page.title}</p>
            <p className="text-sm text-muted-foreground">
              {page.duration} minutes · {LOCATIONS.find((l) => l.value === page.locationType)?.label ?? page.locationType}
            </p>
            <a href={page.link} target="_blank" rel="noreferrer" className="block break-all text-sm text-brand-700 hover:underline">
              {page.link}
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="mr-2 flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" className="h-4 w-4" checked={page.active} disabled={pending} onChange={(e) => run(() => setPageActive(page.id, e.target.checked), e.target.checked ? "Page turned on" : "Page turned off")} />
              {page.active ? "On" : "Off"}
            </label>
            <Button type="button" variant="outline" onClick={() => copy(page.link)}>
              <Copy className="h-4 w-4" aria-hidden /> Copy link
            </Button>
            <Button render={<Link href={`${PAGES_PATH}/${page.id}`} />} nativeButton={false} variant="outline">
              <Pencil className="h-4 w-4" aria-hidden /> Edit
            </Button>
            <Button type="button" variant="outline" className="text-destructive" disabled={pending} onClick={() => remove(page)} aria-label={`Delete ${page.title}`}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
