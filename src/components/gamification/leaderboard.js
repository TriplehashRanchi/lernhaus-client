"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Download, MoreHorizontal, Search, Trophy } from "lucide-react";
import { adjustStudentPoints, exportLeaderboard } from "@/app/dashboard/gamification/actions";
import { BadgeIcon, PointIcon } from "@/components/gamification/icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PERIODS } from "@/lib/gamification-meta";
import { cn } from "@/lib/utils";

const divider = "relative px-4 py-4 font-semibold before:absolute before:left-0 before:top-1/4 before:h-1/2 before:w-px before:bg-border";
const initials = (name) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

function Face({ row, className = "size-9" }) {
  return (
    <Avatar className={cn("shrink-0", className)}>
      {row.avatarUrl && <AvatarImage src={row.avatarUrl} alt="" />}
      <AvatarFallback className="bg-brand-100 text-xs font-semibold text-brand-700">{initials(row.name)}</AvatarFallback>
    </Avatar>
  );
}

// Add or remove points for one student.
function ManageDialog({ row, pointName, onClose }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [amount, setAmount] = useState("");

  function run(fn, success, after) {
    startTransition(async () => {
      try {
        const res = await fn();
        if (!res?.ok) {
          toast.error(res?.error ?? "Something went wrong.");
          return;
        }
        toast.success(success);
        after?.();
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }
  const points = (sign) => run(() => adjustStudentPoints(row.userId, sign * Number(amount)), sign > 0 ? "Points added" : "Points removed", () => setAmount(""));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-md gap-5 overflow-y-auto p-6">
        <DialogTitle className="pr-8 text-xl font-semibold">{row.name}</DialogTitle>
        <DialogDescription>
          {row.points.toLocaleString("en-IN")} {pointName} in the period shown.
        </DialogDescription>
        <div className="space-y-2">
          <p className="text-sm font-semibold">Manage points</p>
          <div className="flex gap-2">
            <Input type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="How many" aria-label="How many points" className="h-10" />
            <Button type="button" disabled={pending || !(Number(amount) > 0)} onClick={() => points(1)} className="h-10 px-4">
              Add
            </Button>
            <Button type="button" variant="outline" disabled={pending || !(Number(amount) > 0)} onClick={() => points(-1)} className="h-10 px-4">
              Remove
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Leaderboard({ rows, period, pointName, pointIcon }) {
  const [query, setQuery] = useState("");
  const [managing, setManaging] = useState(null); // userId
  const [exporting, startExport] = useTransition();
  const q = query.trim().toLowerCase();
  const shown = q ? rows.filter((r) => [r.name, r.email, r.phone].some((v) => v.toLowerCase().includes(q))) : rows;
  // Looked up again on each render, so the window shows the new figures after a change.
  const current = rows.find((r) => r.userId === managing);

  function download() {
    startExport(async () => {
      try {
        const res = await exportLeaderboard(period);
        if (!res?.ok) return toast.error("Could not export.");
        const url = URL.createObjectURL(new Blob(["﻿" + res.csv], { type: "text/csv;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `leaderboard-${period}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-background">
      <div className="px-6 pb-4 pt-6">
        <h1 className="text-2xl font-semibold tracking-tight">Leaderboard</h1>
        <h2 className="mt-5 text-lg font-semibold">Top 5 Performers</h2>
        {rows.length === 0 ? (
          <div className="py-8 text-center">
            <Trophy className="mx-auto h-12 w-12 text-slate-300" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground">Your top five students will appear here.</p>
          </div>
        ) : (
          <ol className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {rows.slice(0, 5).map((r) => (
              <li key={r.userId} className="flex flex-col items-center rounded-xl border border-border px-3 py-4 text-center">
                <span className="text-xs font-bold text-muted-foreground">#{r.rank}</span>
                <Face row={r} className="mt-2 size-12" />
                <p className="mt-2 w-full truncate text-sm font-semibold" title={r.name}>
                  {r.name}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm">
                  <PointIcon icon={pointIcon} className="h-5 w-5" /> {r.points.toLocaleString("en-IN")} {pointName}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>

      <nav aria-label="Period" className="flex gap-6 border-b border-border px-6">
        {PERIODS.map((p) => (
          <Link
            key={p.value}
            href={p.value === "all" ? "/dashboard/gamification/leaderboard" : `/dashboard/gamification/leaderboard?period=${p.value}`}
            aria-current={p.value === period ? "page" : undefined}
            scroll={false}
            className={cn("-mb-px border-b-2 py-3 text-sm font-semibold", p.value === period ? "border-brand-600 text-brand-700" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {p.label}
          </Link>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-3 px-6 py-4">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-600" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, phone or email"
            aria-label="Search students"
            className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-ring focus:ring-3 focus:ring-ring/50"
          />
        </div>
        <Button type="button" variant="outline" onClick={download} disabled={exporting || rows.length === 0} className="h-12 px-4">
          <Download aria-hidden /> Export
        </Button>
      </div>

      {shown.length === 0 ? (
        <p className="border-t border-border px-6 py-12 text-center text-sm text-muted-foreground">
          {rows.length === 0 ? "No students have earned points in this period yet." : "No student matches your search."}
        </p>
      ) : (
        <div className="overflow-x-auto border-t border-border">
          <table className="stack-table w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-base">
                <th scope="col" className="px-6 py-4 font-semibold">Rank</th>
                <th scope="col" className={divider}>User</th>
                <th scope="col" className={divider}>Contact</th>
                <th scope="col" className={divider}>Badge</th>
                <th scope="col" className={divider}>Points</th>
                <th scope="col" className={divider}>Courses</th>
                <th scope="col" className={cn(divider, "text-right")}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.userId} className="border-b border-border last:border-0">
                  <td data-label="Rank" className="px-6 py-4 text-base font-semibold">{r.rank}</td>
                  <td data-label="User" className="px-4 py-4">
                    <span className="flex items-center gap-3">
                      <Face row={r} />
                      <span className="font-semibold">{r.name}</span>
                    </span>
                  </td>
                  <td data-label="Contact" className="px-4 py-4">
                    <p className="break-all">{r.email}</p>
                    {r.phone && <p className="text-muted-foreground">{r.phone}</p>}
                  </td>
                  <td data-label="Badge" className="px-4 py-4">
                    {r.badges[0] ? (
                      <span className="flex items-center gap-2">
                        <BadgeIcon icon={r.badges[0].icon} className="h-8 w-8" />
                        <span>
                          {r.badges[0].name}
                          {r.badges.length > 1 && <span className="text-muted-foreground"> +{r.badges.length - 1}</span>}
                        </span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td data-label="Points" className="whitespace-nowrap px-4 py-4 text-base font-semibold">{r.points.toLocaleString("en-IN")}</td>
                  <td data-label="Courses" className="max-w-xs px-4 py-4">{r.courses.join(", ")}</td>
                  <td className="px-4 py-4">
                    <div className="flex justify-end">
                      <button type="button" onClick={() => setManaging(r.userId)} aria-label={`Manage points of ${r.name}`} title="Manage points" className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-200 text-slate-800 outline-none transition hover:bg-slate-300/50 focus-visible:ring-3 focus-visible:ring-ring/50">
                        <MoreHorizontal className="h-5 w-5" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {current && <ManageDialog key={current.userId} row={current} pointName={pointName} onClose={() => setManaging(null)} />}
    </section>
  );
}
