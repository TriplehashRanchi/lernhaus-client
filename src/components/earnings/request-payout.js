"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { requestPayout } from "@/app/dashboard/earnings/actions";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function RequestPayoutButton({ label, disabled }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [error, setError] = useState("");

  function click() {
    setError("");
    startTransition(async () => {
      try {
        const res = await requestPayout();
        if (res?.ok) {
          toast.success("Payout requested. We will send it to your account soon.");
          router.refresh();
        } else {
          setError(res?.error ?? "Could not request the payout.");
        }
      } catch {
        setError("Network problem. Please try again.");
      }
    });
  }

  return (
    <div>
      <Button type="button" size="lg" onClick={click} disabled={disabled || pending || !hydrated} className="h-11 px-6 font-semibold">
        {pending && <Spinner size={16} label="Requesting" className="text-current" />}
        {label}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
