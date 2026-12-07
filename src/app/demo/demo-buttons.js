"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { enterDemo } from "./actions";

export function DemoButtons() {
  const [error, setError] = useState("");
  const [entering, setEntering] = useState(null);
  const [pending, startTransition] = useTransition();

  function enter(as) {
    setError("");
    setEntering(as);
    startTransition(async () => {
      // A successful sign-in redirects, so a result only ever comes back for a problem.
      const result = await enterDemo(as);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="mt-10 w-full">
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <Button type="button" className="h-14 w-full rounded-xl bg-primary text-lg font-semibold hover:bg-brand-700" disabled={pending} onClick={() => enter("creator")}>
        {pending && entering === "creator" ? "Entering the demo…" : "Enter demo"}
      </Button>
      <p className="mt-6 text-center text-lg text-slate-800">
        OR,{" "}
        <button
          type="button"
          disabled={pending}
          onClick={() => enter("student")}
          className="font-medium text-brand-600 underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none disabled:opacity-50"
        >
          {pending && entering === "student" ? "Entering…" : "Enter as student"}
        </button>
      </p>
    </div>
  );
}
