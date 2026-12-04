"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { resetDemoAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { askConfirm } from "@/components/confirm";

// Replaces the shared demo school with fresh sample data. It can take several seconds.
export function ResetDemoButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  async function reset() {
    const yes = await askConfirm({
      title: "Reset demo",
      message: "Reset the demo school? Everything buyers changed is replaced with fresh sample data.",
      action: "Reset demo",
    });
    if (!yes) return;
    startTransition(async () => {
      try {
        const res = await resetDemoAction();
        if (res?.ok) {
          toast.success("Demo school reset");
          router.refresh();
        } else toast.error(res?.error ?? "That did not work. Please try again.");
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <Button type="button" size="lg" disabled={pending} onClick={reset} className="h-10">
      {pending && <Spinner size={14} label="Resetting" className="text-current" />} Reset demo
    </Button>
  );
}
