"use client";

import { useMemo, useState } from "react";
import { Linkify } from "@/components/community/linkify";
import { safeCut } from "@/lib/linkify";

// A long post is cut after about three lines or 180 characters, with "… See more" at the end of the
// cut text. Clicking it shows the whole post. `startOpen` shows it all from the start (not used by the feed).
const LIMIT = 180;
const MAX_LINES = 3;

function preview(text) {
  const lines = text.split("\n");
  let out = lines.slice(0, MAX_LINES).join("\n");
  let cut = lines.length > MAX_LINES;
  if (out.length > LIMIT) {
    // Cut after the limit, but never in the middle of a web address (it would be a broken link).
    const end = safeCut(out, LIMIT);
    out = out.slice(0, end);
    if (end === LIMIT) {
      const space = out.lastIndexOf(" ");
      if (space > LIMIT * 0.6) out = out.slice(0, space); // otherwise end on a whole word
    }
    cut = true;
  }
  return { text: out.trimEnd(), cut };
}

const link = "font-semibold text-sky-600 hover:underline";

export function ExpandableText({ text, startOpen = false, className }) {
  const [open, setOpen] = useState(startOpen);
  const short = useMemo(() => preview(text), [text]);

  if (!short.cut) {
    return (
      <p className={className}>
        <Linkify text={text} />
      </p>
    );
  }
  return open ? (
    <p className={className}>
      <Linkify text={text} />{" "}
      <button type="button" onClick={() => setOpen(false)} className={link}>
        See less
      </button>
    </p>
  ) : (
    <p className={className}>
      <Linkify text={short.text} />…{" "}
      <button type="button" onClick={() => setOpen(true)} className={link}>
        See more
      </button>
    </p>
  );
}
