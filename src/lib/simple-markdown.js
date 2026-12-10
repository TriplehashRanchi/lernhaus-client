// The small piece of markdown the policy pages use (customers/<id>/brand.js "policies"):
// "## " and "### " headings, paragraphs separated by a blank line, and "- " lists. Everything else
// is plain text: React escapes it, so no HTML ever reaches the page.
export function markdownToBlocks(text) {
  const blocks = [];
  for (const chunk of String(text ?? "").replace(/\r\n/g, "\n").split(/\n\s*\n/)) {
    const lines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    if (lines.every((l) => l.startsWith("- "))) {
      blocks.push({ type: "ul", items: lines.map((l) => l.slice(2).trim()) });
      continue;
    }
    for (const [i, line] of lines.entries()) {
      if (line.startsWith("### ")) blocks.push({ type: "h3", text: line.slice(4).trim() });
      else if (line.startsWith("## ")) blocks.push({ type: "h2", text: line.slice(3).trim() });
      else {
        const rest = lines.slice(i).join(" ");
        blocks.push({ type: "p", text: rest });
        break;
      }
    }
  }
  return blocks;
}
