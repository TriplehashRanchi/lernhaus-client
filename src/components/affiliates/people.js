"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Link2, Mail, MoreHorizontal, Pause, Play, Plus } from "lucide-react";
import { invite, sendInviteAgain, setStatus } from "@/app/dashboard/affiliates/actions";
import { big, copyText, square, th } from "@/components/affiliates/shared";
import { useRunner } from "@/components/courses/use-runner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { offerPath } from "@/lib/affiliate-meta";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/confirm";

function InviteForm({ onDone }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState({});

  function submit(e) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const res = await invite({ name, email });
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          if (!res?.fieldErrors) toast.error(res?.error ?? "Could not invite.");
          return;
        }
        if (res.emailed) toast.success("Invitation sent");
        else toast.warning("Added, but the email could not be sent. Use “Send invitation again”.");
        router.refresh();
        onDone();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  const field = (id, label, value, set, extra) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(e) => set(e.target.value)} aria-invalid={Boolean(errors[extra.key])} className="h-12 text-base md:text-base" type={extra.type} placeholder={extra.placeholder} />
      {errors[extra.key] && <p className="text-xs text-destructive">{errors[extra.key]}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {field("aff-name", "Name", name, setName, { key: "name", placeholder: "Asha Kumari" })}
      {field("aff-email", "Email", email, setEmail, { key: "email", type: "email", placeholder: "asha@example.com" })}
      <div className="flex justify-end pt-2">
        <Button type="submit" size="lg" disabled={pending || !name.trim() || !email.trim()} className={big}>
          {pending ? "Inviting…" : "Send invitation"}
        </Button>
      </div>
    </form>
  );
}

//   offers: the published offers affiliates can promote now: [{ id, title, slug }]
export function AffiliatePeople({ people, offers, creatorSlug }) {
  const { run, pending } = useRunner();
  const [inviting, setInviting] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="lg" onClick={() => setInviting(true)} className={big}>
          <Plus aria-hidden /> Invite affiliate
        </Button>
      </div>
      <section aria-label="All affiliates" className="overflow-hidden rounded-2xl border border-border bg-background">
        {people.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-muted-foreground">Invite someone to promote your offers. They get an email with a login link.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="stack-table w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-base">
                  <th scope="col" className="px-6 py-4 font-semibold">Name</th>
                  <th scope="col" className={th}>Code</th>
                  <th scope="col" className={th}>Invited</th>
                  <th scope="col" className={th}>Status</th>
                  <th scope="col" className={cn(th, "text-right")}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="px-6 py-4">
                      <p className="font-semibold">{p.name}</p>
                      <p className="break-all text-muted-foreground">{p.email}</p>
                    </td>
                    <td data-label="Code" className="px-4 py-4 font-mono">{p.code}</td>
                    <td data-label="Invited" className="whitespace-nowrap px-4 py-4">{formatDate(p.invitedAt)}</td>
                    <td data-label="Status" className="px-4 py-4">
                      <span className={cn("inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide", p.status === "ACTIVE" ? "bg-green-600 text-white" : "bg-amber-100 text-amber-800")}>
                        {p.status === "ACTIVE" ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger aria-label={`Actions for ${p.name}`} disabled={pending} className={square}>
                            <MoreHorizontal className="h-5 w-5" aria-hidden />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-72">
                            {offers.length === 0 && <p className="px-2 py-1.5 text-xs text-muted-foreground">Switch affiliates on for a published offer to get links.</p>}
                            {offers.map((o) => (
                              <DropdownMenuItem key={o.id} onClick={() => copyText(`${window.location.origin}${offerPath(creatorSlug, o.slug, p.code)}`, "Link copied")}>
                                <Link2 aria-hidden /> <span className="truncate">Copy link: {o.title}</span>
                              </DropdownMenuItem>
                            ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => run(() => sendInviteAgain(p.id), { success: "Invitation sent" })}>
                              <Mail aria-hidden /> Send invitation again
                            </DropdownMenuItem>
                            {p.status === "ACTIVE" ? (
                              <DropdownMenuItem onClick={async () => (await askConfirm({ title: "Pause affiliate", message: `Are you sure you want to pause ${p.name}? Their links stop earning until you resume them.`, action: "Pause" })) && run(() => setStatus(p.id, "PAUSED"), { success: "Affiliate paused" })}>
                                <Pause aria-hidden /> Pause
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => run(() => setStatus(p.id, "ACTIVE"), { success: "Affiliate resumed" })}>
                                <Play aria-hidden /> Resume
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Dialog open={inviting} onOpenChange={setInviting}>
        {/* Wider than the standard window, and no outline: only a soft shadow sets it apart. */}
        <DialogContent className="gap-6 px-8 py-10 ring-0" style={{ maxWidth: "min(33rem, calc(100% - 2rem))", boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)" }}>
          <DialogTitle className="text-xl font-semibold">Invite an affiliate</DialogTitle>
          <DialogDescription>Use an email that is not a creator account on this platform.</DialogDescription>
          {inviting && <InviteForm onDone={() => setInviting(false)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
