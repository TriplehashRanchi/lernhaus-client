import { CheckCheck, ExternalLink, FileText, Play } from "lucide-react";
import { fillTemplate } from "@/lib/whatsapp-meta";
import { cn } from "@/lib/utils";

// On WhatsApp, *text* is bold.
function rich(text) {
  return text.split(/(\*[^*\n]+\*)/g).map((part, i) => (/^\*[^*\n]+\*$/.test(part) ? <strong key={i}>{part.slice(1, -1)}</strong> : part));
}

// A template as the student will see it: the message with example details in the blanks, and its button.
//   clamp: show only the start, fading out (for a card in the grid)
//   header: the file above the text, { type: IMAGE | DOCUMENT | VIDEO, url, name }
export function WhatsappBubble({ body, buttonText, header, clamp = false, className }) {
  return (
    <div className={cn("relative w-full max-w-xs", className)}>
      {/* The little tail of a chat bubble. */}
      <span aria-hidden className="absolute -left-2 top-0 h-0 w-0 border-r-[10px] border-t-[10px] border-r-transparent border-t-white drop-shadow-[0_1px_0_rgba(0,0,0,0.06)]" />
      <div className="overflow-hidden rounded-2xl rounded-tl-none bg-white shadow-[0_1px_2px_rgba(0,0,0,0.14)]">
        {header?.type === "IMAGE" && header.url && (
          // A plain image: it is the school's own upload, shown as WhatsApp will show it.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={header.url} alt="" className={cn("m-1 block h-auto w-[calc(100%-0.5rem)] rounded-xl bg-slate-100 object-contain", clamp ? "max-h-36" : "max-h-72")} />
        )}
        {header?.type === "VIDEO" && (
          <div className={cn("m-1 flex items-center justify-center rounded-xl bg-slate-800 text-white", clamp ? "h-28" : "h-40")}>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50">
              <Play className="h-5 w-5 fill-current" aria-hidden />
            </span>
          </div>
        )}
        {header?.type === "DOCUMENT" && (
          <div className="m-1 flex items-center gap-2.5 rounded-xl bg-slate-100 px-3 py-3 text-sm text-slate-700">
            <FileText className="h-6 w-6 shrink-0 text-red-500" aria-hidden />
            <span className="min-w-0 truncate font-medium">{header.name || "Document.pdf"}</span>
          </div>
        )}
      <p className={cn("whitespace-pre-wrap break-words px-3.5 pt-2.5 text-sm leading-relaxed text-slate-800", clamp && "overflow-hidden [mask-image:linear-gradient(to_bottom,black_75%,transparent)]", clamp && (header ? "max-h-[6.5rem]" : "max-h-[13rem]"))}>
        {body ? rich(fillTemplate(body)) : <span className="text-slate-400">Your message shows here</span>}
      </p>
      <p className="flex items-center justify-end gap-1 px-3 pb-1.5 pt-0.5 text-[11px] text-slate-400">
        12:00 <CheckCheck className="h-3.5 w-3.5 text-sky-500" aria-hidden />
      </p>
      {buttonText && (
        <p className="flex items-center justify-center gap-1.5 border-t border-slate-200 px-3 py-2 text-sm font-medium text-sky-600">
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden /> <span className="truncate">{buttonText}</span>
        </p>
      )}
      </div>
    </div>
  );
}

// The chat wallpaper behind a bubble.
export function ChatBackdrop({ className, children }) {
  return <div className={cn("bg-[#efe7dd] bg-[url('/whatsapp-wallpaper.png')] bg-[length:360px_auto] p-5", className)}>{children}</div>;
}
