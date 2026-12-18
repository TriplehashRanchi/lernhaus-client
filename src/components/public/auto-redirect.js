"use client";

import { useEffect, useState } from "react";

// On the receipt page: counts down, then sends the buyer on to the creator's own page.
export function AutoRedirect({ url, seconds }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) {
      window.location.assign(url);
      return;
    }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left, url]);
  return (
    <p role="status" className="mt-4 rounded-lg bg-background px-4 py-3 text-center text-sm text-muted-foreground shadow-sm">
      Taking you to the next page in {Math.max(left, 0)} {left === 1 ? "second" : "seconds"}…{" "}
      <a href={url} className="font-medium text-foreground underline">
        Go now
      </a>
    </p>
  );
}
