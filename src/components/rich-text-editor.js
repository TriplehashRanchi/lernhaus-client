"use client";

import { useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import { Bold, Italic, Link2, Link2Off, List, ListOrdered, Underline as UnderlineIcon } from "lucide-react";
import { cn } from "@/lib/utils";

function ToolButton({ label, active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the editor selection while clicking a toolbar button.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-md border border-transparent text-foreground transition hover:bg-muted disabled:opacity-40",
        active && "border-border bg-muted"
      )}
    >
      {children}
    </button>
  );
}

function safeUrl(value) {
  const v = value.trim();
  if (!v) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    return ["http:", "https:", "mailto:"].includes(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
}

// Bold, italic, underline, headings, lists and links. The HTML it produces is sanitised
// again on the server before it is stored (src/lib/rich-text.js).
export function RichTextEditor({ value, onChange, placeholder, invalid, id }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [linkError, setLinkError] = useState("");

  const editor = useEditor({
    immediatelyRender: false,
    // Re-render the toolbar when the selection or formatting changes.
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
      }),
      Placeholder.configure({ placeholder: placeholder ?? "Write something…" }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        id: id ?? "",
        class: "rich-text min-h-40 px-4 py-3 outline-none",
        "aria-label": "Description",
      },
    },
    onUpdate: ({ editor: ed }) => onChange?.(ed.isEmpty ? "" : ed.getHTML()),
  });

  const state = editor
    ? {
        bold: editor.isActive("bold"),
        italic: editor.isActive("italic"),
        underline: editor.isActive("underline"),
        bullet: editor.isActive("bulletList"),
        ordered: editor.isActive("orderedList"),
        link: editor.isActive("link"),
        block: editor.isActive("heading", { level: 2 })
          ? "h2"
          : editor.isActive("heading", { level: 3 })
            ? "h3"
            : "p",
      }
    : null;

  if (!editor || !state) {
    return <div className="min-h-56 rounded-xl border border-border bg-background" aria-hidden />;
  }

  function openLink() {
    setLinkValue(editor.getAttributes("link").href ?? "");
    setLinkError("");
    setLinkOpen(true);
  }

  function applyLink() {
    const url = safeUrl(linkValue);
    if (!url) {
      setLinkError("Enter a valid web address, like https://example.com");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    setLinkOpen(false);
  }

  function setBlock(next) {
    const chain = editor.chain().focus();
    if (next === "p") chain.setParagraph().run();
    else chain.setHeading({ level: next === "h2" ? 2 : 3 }).run();
  }

  return (
    <div
      className={cn(
        "rounded-xl border bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        invalid ? "border-destructive" : "border-border"
      )}
    >
      <div className="flex flex-wrap items-center gap-1 border-b border-border p-2">
        <select
          aria-label="Text style"
          value={state.block}
          onChange={(e) => setBlock(e.target.value)}
          className="h-9 rounded-md border border-border bg-background px-2 text-sm outline-none"
        >
          <option value="p">Normal</option>
          <option value="h2">Heading</option>
          <option value="h3">Subheading</option>
        </select>
        <ToolButton label="Bold" active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
          <Bold className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Underline" active={state.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <UnderlineIcon className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Italic" active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Italic className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Bulleted list" active={state.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <List className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Numbered list" active={state.ordered} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <ListOrdered className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Add link" active={state.link} onClick={openLink}>
          <Link2 className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          label="Remove link"
          disabled={!state.link}
          onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}
        >
          <Link2Off className="h-4 w-4" />
        </ToolButton>
      </div>

      {linkOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface p-2">
          <input
            autoFocus
            type="url"
            value={linkValue}
            onChange={(e) => setLinkValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
              if (e.key === "Escape") setLinkOpen(false);
            }}
            placeholder="https://example.com"
            aria-label="Link address"
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-ring"
          />
          <button type="button" onClick={applyLink} className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground">
            Apply
          </button>
          <button type="button" onClick={() => setLinkOpen(false)} className="h-9 rounded-md px-3 text-sm text-muted-foreground hover:bg-muted">
            Cancel
          </button>
          {linkError && <p className="w-full text-xs text-destructive">{linkError}</p>}
        </div>
      )}

      <EditorContent editor={editor} />
    </div>
  );
}
