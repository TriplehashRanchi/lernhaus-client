"use client";

import { useEffect, useRef, useState } from "react";
import { Link2, Share2 } from "lucide-react";
import { toast } from "@/components/toast";

// Brand marks, drawn here because the icon library has no logos.
const Facebook = (
  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden>
    <path d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.8c0-.9.3-1.5 1.6-1.5h1.7V3.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2v2.3H7.6V13h2.7v8h3.2z" />
  </svg>
);
const LinkedIn = (
  <span aria-hidden className="text-[15px] font-bold leading-none">
    in
  </span>
);
const Twitter = (
  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden>
    <path d="M22 5.9c-.7.3-1.5.5-2.4.6.9-.5 1.5-1.3 1.8-2.3-.8.5-1.7.8-2.6 1a4.1 4.1 0 0 0-7 3.7A11.6 11.6 0 0 1 3.4 4.6a4.1 4.1 0 0 0 1.3 5.5c-.7 0-1.3-.2-1.9-.5 0 2 1.4 3.7 3.3 4.1-.6.2-1.2.2-1.9.1.5 1.6 2 2.8 3.8 2.9A8.2 8.2 0 0 1 2 18.4a11.6 11.6 0 0 0 6.3 1.8c7.5 0 11.7-6.3 11.5-12v-.5c.8-.6 1.5-1.3 2.2-1.8z" />
  </svg>
);
const WhatsApp = (
  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden>
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-1.4-.7-2.4-1.3-3.3-2.9-.1-.3.1-.4.2-.5l.4-.5.2-.4c.1-.1 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.6.6-.9 1.3-.9 2.1.1 1 .5 1.9 1.1 2.7 1.2 1.7 2.7 2.9 4.5 3.6 1.7.7 2.4.5 3.1.4.7-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.3-.2-.5-.3z" />
  </svg>
);

// "Share" under a post. It opens a small bubble above the button with Facebook, LinkedIn, X (Twitter),
// WhatsApp and Copy link. The address is the post's own page, which only students of that creator (and
// the creator) can open; anyone else who follows it is asked to sign in or sees a not-found page.
export function ShareMenu({ postId, body, className }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const address = () => `${window.location.origin}/learn/community/${postId}`;
  const snippet = body.length > 120 ? `${body.slice(0, 117)}…` : body;

  function openWindow(url) {
    window.open(url, "_blank", "noopener,noreferrer,width=640,height=560");
    setOpen(false);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(address());
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy.");
    }
    setOpen(false);
  }

  const options = [
    { label: "Share on Facebook", color: "#3b5998", icon: Facebook, go: () => openWindow(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(address())}`) },
    { label: "Share on LinkedIn", color: "#0a66c2", icon: LinkedIn, go: () => openWindow(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(address())}`) },
    { label: "Share on X (Twitter)", color: "#1da1f2", icon: Twitter, go: () => openWindow(`https://twitter.com/intent/tweet?url=${encodeURIComponent(address())}&text=${encodeURIComponent(snippet)}`) },
    { label: "Share on WhatsApp", color: "#25d366", icon: WhatsApp, go: () => openWindow(`https://wa.me/?text=${encodeURIComponent(`${snippet}\n${address()}`)}`) },
    { label: "Copy link", color: "#1d8cf8", icon: <Link2 className="h-5 w-5" aria-hidden />, go: copy },
  ];

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="true" className={className}>
        <Share2 className="h-5 w-5" aria-hidden /> Share
      </button>
      {open && (
        <div role="menu" aria-label="Share this post" className="absolute bottom-full right-0 z-30 mb-3 flex items-center gap-3 rounded-full border border-border bg-background px-4 py-2.5 shadow-lg">
          {options.map((o) => (
            <button
              key={o.label}
              type="button"
              role="menuitem"
              onClick={o.go}
              aria-label={o.label}
              title={o.label}
              style={{ background: o.color }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition hover:opacity-90"
            >
              {o.icon}
            </button>
          ))}
          <span aria-hidden className="absolute -bottom-1.5 right-7 h-3 w-3 rotate-45 border-b border-r border-border bg-background" />
        </div>
      )}
    </div>
  );
}
