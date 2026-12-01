"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";

// Runs a server action, shows errors as toasts and refreshes server data on success.
export function useRunner() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function run(fn, { success, onDone } = {}) {
    startTransition(async () => {
      try {
        const res = await fn();
        if (!res?.ok) {
          toast.error(res?.error ?? "Something went wrong.");
          return;
        }
        if (success) toast.success(success);
        onDone?.(res);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }
  return { run, pending };
}
