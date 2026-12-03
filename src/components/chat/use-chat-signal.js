"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

// Calls onSignal when something new may have arrived in the given Realtime topics (see lib/realtime.js). It also
// calls it now and then while the page is open, and when the window is focused again, so a dropped connection only
// means a short delay. The signal carries nothing: the caller asks the server for what is new.
export function useChatSignal(topics, onSignal, { everyMs = 15000 } = {}) {
  const latest = useRef(onSignal);
  useEffect(() => {
    latest.current = onSignal;
  });
  const key = topics.filter(Boolean).join("|");

  useEffect(() => {
    const names = key ? key.split("|") : [];
    let supabase = null;
    let channels = [];
    try {
      supabase = createClient();
      channels = names.map((name) => supabase.channel(name).on("broadcast", { event: "ping" }, () => latest.current()).subscribe());
    } catch {
      // No live connection: the timer below still keeps the chat up to date.
    }
    const timer = setInterval(() => document.visibilityState === "visible" && latest.current(), everyMs);
    const onFocus = () => latest.current();
    window.addEventListener("focus", onFocus);
    return () => {
      for (const channel of channels) supabase.removeChannel(channel);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [key, everyMs]);
}
