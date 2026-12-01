"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { ArrowLeft, Monitor, Smartphone } from "lucide-react";
import { saveAutomation, testAutomation, uploadEmailImage } from "@/app/dashboard/automations/actions";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AUTOMATIONS, BUTTON_MAX, SAMPLE_RECEIPT, SAMPLE_VARS, SUBJECT_MAX } from "@/lib/automation-meta";
import { renderAutomation } from "@/lib/automation-render";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/confirm";

const Problem = ({ children }) =>
  children ? (
    <p role="alert" className="text-xs text-destructive">
      {children}
    </p>
  ) : null;

// The window that asks where to send a test of what is on screen.
function TestDialog({ open, onOpenChange, defaultTo, onSend }) {
  const [to, setTo] = useState(defaultTo);
  const [pending, startTransition] = useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md gap-4 p-6">
        <DialogTitle className="text-xl font-semibold">Send a test email</DialogTitle>
        <DialogDescription>It uses what you see now, with made-up details. You can send 5 an hour.</DialogDescription>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(() => onSend(to));
          }}
          className="space-y-4"
        >
          <Input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="Email address to send the test to" aria-label="Email address to send the test to" className="h-11" autoFocus />
          <Button type="submit" disabled={pending || !to.trim()} className="h-10 px-6">
            {pending ? "Sending…" : "Send"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Edit one automatic email: the words on the left, how it will look on the right.
export function TemplateEditor({ kind, template, creatorName, fromName, creatorEmail }) {
  const meta = AUTOMATIONS[kind];
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [buttonText, setButtonText] = useState(template.buttonText);
  const [delay, setDelay] = useState(String(template.delay));
  const [saved, setSaved] = useState(() => JSON.stringify([template.subject, template.body, template.buttonText, String(template.delay)]));
  const [errors, setErrors] = useState({});
  const [testing, setTesting] = useState(false);
  const [phone, setPhone] = useState(false);
  // Where a clicked variable goes: the field the cursor was in last.
  const target = useRef("body");
  const editorRef = useRef(null);
  const subjectRef = useRef(null);
  const buttonRef = useRef(null);

  const dirty = saved !== JSON.stringify([subject, body, buttonText, delay]);
  const input = () => ({ subject, body, buttonText, delay: meta.delay ? Number(delay) : 0 });

  const preview = renderAutomation({
    template: { subject, body, buttonText },
    vars: { ...SAMPLE_VARS, creator: creatorName },
    from: fromName || creatorName,
    receipt: kind === "PURCHASE_CONFIRMATION" ? SAMPLE_RECEIPT : undefined,
    unsubscribeUrl: kind === "PURCHASE_CONFIRMATION" ? undefined : "#",
  });

  function insert(name) {
    const token = `{${name}}`;
    const field = target.current;
    if (field === "body") {
      editorRef.current?.chain().focus().insertContent(token).run();
      return;
    }
    const [value, set, ref] = field === "subject" ? [subject, setSubject, subjectRef] : [buttonText, setButtonText, buttonRef];
    const start = ref.current?.selectionStart ?? value.length;
    const end = ref.current?.selectionEnd ?? value.length;
    set(value.slice(0, start) + token + value.slice(end));
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  function save() {
    startTransition(async () => {
      try {
        const res = await saveAutomation(kind, input());
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          toast.error(res?.error ?? "Could not save.");
          return;
        }
        setErrors({});
        setSaved(JSON.stringify([subject, body, buttonText, delay]));
        toast.success("Email saved");
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  async function sendTest(to) {
    try {
      const res = await testAutomation(kind, input(), to);
      if (!res?.ok) {
        setErrors(res?.fieldErrors ?? {});
        toast.error(res?.error ?? "Could not send the test.");
        return;
      }
      setErrors({});
      toast.success("Test email sent");
      setTesting(false);
    } catch {
      toast.error("Network problem. Please try again.");
    }
  }

  async function uploadImage(file) {
    const fd = new FormData();
    fd.set("image", file);
    const res = await uploadEmailImage(fd);
    if (!res?.ok) throw new Error(res?.error ?? "Could not upload the image.");
    return res.url;
  }

  async function back() {
    if (dirty && !(await askConfirm({ title: "Leave without saving", message: "Are you sure you want to leave? Your changes to this email will be lost.", action: "Leave" }))) return;
    router.push("/dashboard/automations");
  }

  const view = (on) => cn("flex h-8 w-9 items-center justify-center rounded-md transition", on ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-muted");

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-3 sm:px-6">
        <button type="button" onClick={back} aria-label="Back to automations" className="flex h-10 w-10 items-center justify-center rounded-full bg-muted hover:bg-slate-200">
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold leading-tight">Edit email</h1>
          <p className="truncate text-sm text-muted-foreground">{meta.title}</p>
        </div>
        <Button type="button" variant="outline" onClick={() => setTesting(true)} className="h-10 px-4">
          Send test email
        </Button>
        <Button type="button" onClick={save} disabled={pending || !dirty} className="h-10 px-6">
          {pending ? "Saving…" : "Save"}
        </Button>
      </header>

      <div className="grid flex-1 gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5 rounded-2xl border border-border bg-background p-5">
          <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-700">
            {meta.when}. {meta.note}
          </p>

          {meta.delay && (
            <div className="space-y-2">
              <Label htmlFor="delay">{meta.delay.label}</Label>
              <Input id="delay" type="number" inputMode="numeric" min={meta.delay.min} max={meta.delay.max} value={delay} onChange={(e) => setDelay(e.target.value)} aria-invalid={Boolean(errors.delay)} className="h-11 w-32" />
              <Problem>{errors.delay}</Problem>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="subject">Subject</Label>
            <Input ref={subjectRef} id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} onFocus={() => (target.current = "subject")} maxLength={SUBJECT_MAX} aria-invalid={Boolean(errors.subject)} className="h-11" />
            <Problem>{errors.subject}</Problem>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Variables</p>
            <p className="text-xs text-muted-foreground">Click one to put it where your cursor is. Each is replaced with the real detail when the email is sent.</p>
            <ul className="flex flex-wrap gap-2">
              {meta.variables.map((v) => (
                <li key={v}>
                  <button
                    type="button"
                    // Keeps the cursor where it is while clicking.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insert(v)}
                    className="rounded-full border border-brand-100 bg-brand-50 px-3 py-1 font-mono text-xs font-semibold text-brand-700 hover:bg-brand-100"
                  >
                    {`{${v}}`}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Message</p>
            <RichTextEditor
              value={template.body}
              onChange={setBody}
              onReady={(editor) => (editorRef.current = editor)}
              onFocus={() => (target.current = "body")}
              label="Email message"
              invalid={Boolean(errors.body)}
              emoji
              onImageUpload={uploadImage}
              minHeight="min-h-56"
            />
            <Problem>{errors.body}</Problem>
          </div>

          <div className="space-y-2">
            <Label htmlFor="button-text">Button text</Label>
            <Input ref={buttonRef} id="button-text" value={buttonText} onChange={(e) => setButtonText(e.target.value)} onFocus={() => (target.current = "button")} maxLength={BUTTON_MAX} aria-invalid={Boolean(errors.buttonText)} className="h-11" />
            <p className="text-xs text-muted-foreground">The button under your message. It always leads to the right page.</p>
            <Problem>{errors.buttonText}</Problem>
          </div>
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-border bg-background">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Preview with made-up details</p>
                <p className="truncate text-sm font-semibold">{preview.subject || "(no subject)"}</p>
              </div>
              <div className="flex shrink-0 gap-1" role="group" aria-label="Preview size">
                <button type="button" onClick={() => setPhone(false)} aria-pressed={!phone} aria-label="Computer view" className={view(!phone)}>
                  <Monitor className="h-4 w-4" aria-hidden />
                </button>
                <button type="button" onClick={() => setPhone(true)} aria-pressed={phone} aria-label="Phone view" className={view(phone)}>
                  <Smartphone className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
            <div className="flex justify-center bg-slate-100">
              {/* Sandboxed: nothing inside the preview can run or navigate. */}
              <iframe title="Email preview" sandbox="" srcDoc={preview.html} className="h-[40rem] border-0 bg-slate-100 transition-all" style={{ width: phone ? 375 : "100%", maxWidth: "100%" }} />
            </div>
          </div>
        </div>
      </div>

      {testing && <TestDialog open={testing} onOpenChange={setTesting} defaultTo={creatorEmail} onSend={sendTest} />}
    </div>
  );
}
