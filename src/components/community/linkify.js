import { splitLinks } from "@/lib/linkify";

// Text with its web addresses turned into links. They open in a new tab, and `nofollow` / `ugc` tell search
// engines the link was written by a user. Used for posts, reposts and comments.
export function Linkify({ text }) {
  return splitLinks(text).map((part, i) =>
    part.href ? (
      <a key={i} href={part.href} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all text-sky-600 hover:underline">
        {part.text}
      </a>
    ) : (
      part.text
    )
  );
}
