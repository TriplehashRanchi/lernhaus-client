"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { enterDemo } from "./actions";

export function DemoButtons() {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function enter(as) {
    setError("");
    startTransition(async () => {
      // A successful sign-in redirects, so a result only ever comes back for a problem.
      const result = await enterDemo(as);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="mt-8 w-full">
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-3">
        <Button type="button" size="lg" className="h-11 w-full" disabled={pending} onClick={() => enter("creator")}>
          Enter demo
        </Button>
        <Button type="button" size="lg" variant="outline" className="h-11 w-full" disabled={pending} onClick={() => enter("student")}>
          Enter as student
        </Button>
      </div>
    </div>
  );
}
