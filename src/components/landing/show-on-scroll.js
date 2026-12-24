"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Keeps its children hidden at the top of the page and slides them in once the visitor has scrolled down a bit.
export function ShowOnScroll({ after = 500, className, children }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const check = () => setShown(window.scrollY > after);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [after]);

  return (
    <div
      aria-hidden={!shown}
      inert={!shown}
      className={cn("transition duration-300 ease-out", shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0", className)}
    >
      {children}
    </div>
  );
}
