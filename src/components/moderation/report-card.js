"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2, X } from "lucide-react";
import { resolveReport } from "@/app/moderation/actions";
import { askConfirm } from "@/components/confirm";
import { toast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/community-text";

const KIND = { POST: "post", COMMENT: "comment", MESSAGE: "message" };
const STATUS = { REMOVED: "Removed", DISMISSED: "Dismissed" };

// One reported post, comment or message: what it says, who wrote it, every report on it, and the creator's choices.
export function ReportCard({ item, done }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const what = KIND[item.kind] ?? "item";
  const c = item.content;

  async function act(action) {
    if (action === "remove" && c) {
      const ok = await askConfirm({ title: `Remove this ${what}`, message: `Are you sure you want to remove this ${what}? Everyone stops seeing it, and this cannot be undone.`, action: "Remove" });
      if (!ok) return;
    }
    setBusy(action);
    const res = await resolveReport({ kind: item.kind, targetId: item.targetId, action }).catch(() => null);
    setBusy("");
    if (!res?.ok) return toast.error(res?.error ?? "Something went wrong. Please try again.");
    toast.success(action === "remove" ? `${what[0].toUpperCase()}${what.slice(1)} removed` : "Report dismissed");
    router.refresh();
  }

  const link = item.kind === "POST" ? `/dashboard/community/${item.targetId}` : item.kind === "COMMENT" && c?.postId ? `/dashboard/community/${c.postId}` : null;

  return (
    <article className="rounded-2xl border border-border bg-background p-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
          {item.reports.length} report{item.reports.length > 1 ? "s" : ""}
        </span>
        <span>{c?.where ?? `A ${what}`}</span>
        {done && <span className="ml-auto text-xs font-medium">{STATUS[item.status] ?? ""}</span>}
      </div>

      {c ? (
        <div className="mt-3 rounded-xl bg-muted/60 p-4">
          <p className="text-sm font-semibold text-slate-900">
            {c.author} <span className="font-normal text-muted-foreground">· {timeAgo(c.at)}</span>
          </p>
          {c.text ? <p className="mt-1 line-clamp-6 whitespace-pre-wrap break-words text-[15px] text-slate-800">{c.text}</p> : null}
          {c.extra ? <p className="mt-1 text-sm text-muted-foreground">{c.extra}</p> : null}
          {link ? (
            <Link href={link} className="mt-2 inline-block text-sm font-medium text-primary hover:underline">
              Open the post
            </Link>
          ) : null}
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">This {what} has already been deleted.</p>
      )}

      <ul className="mt-4 space-y-2">
        {item.reports.map((r) => (
          <li key={r.id} className="text-sm">
            <span className="font-medium text-slate-900">{r.reason}</span>
            <span className="text-muted-foreground">
              {" "}
              · {r.by} · {timeAgo(r.at)}
            </span>
            {r.details ? <p className="mt-0.5 whitespace-pre-wrap break-words text-muted-foreground">“{r.details}”</p> : null}
          </li>
        ))}
      </ul>

      {!done && (
        <div className="mt-5 flex flex-wrap gap-2">
          {c ? (
            <Button variant="destructive" onClick={() => act("remove")} disabled={Boolean(busy)}>
              <Trash2 aria-hidden /> {busy === "remove" ? "Removing…" : `Remove ${what}`}
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => act("dismiss")} disabled={Boolean(busy)}>
            <X aria-hidden /> {busy === "dismiss" ? "Dismissing…" : c ? "Dismiss" : "Close"}
          </Button>
        </div>
      )}
    </article>
  );
}
