"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ImageIcon, Search, X } from "lucide-react";
import { toast } from "@/components/toast";
import { addGroup, editGroup, saveChannel } from "@/app/dashboard/community/channel-actions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { NAME_MAX } from "@/lib/channel-constants";
import { shrinkImage } from "@/lib/shrink-image";
import { cn } from "@/lib/utils";

// The windows of the community menu: a group and a channel. Big, no border, a soft shadow. Each one
// is mounted fresh every time it opens (see Window), so the form always starts from what is being edited.

const field = "h-12 w-full rounded-lg border border-border bg-background px-3.5 text-base outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive";
const labelClass = "text-[15px] font-medium";
const primary = "h-12 rounded-xl bg-brand-600 px-6 text-base font-semibold text-white transition hover:bg-brand-700 disabled:bg-slate-200 disabled:text-slate-400";

function Window({ open, onOpenChange, title, description, children, wide }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden p-0"
        style={{ maxWidth: wide ? "36rem" : "32rem", maxHeight: "88vh", display: "flex", flexDirection: "column", boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)" }}
      >
        <div className="relative shrink-0 px-6 pb-3 pt-5">
          <DialogTitle className="pr-12 text-xl font-semibold">{title}</DialogTitle>
          <DialogDescription className="sr-only">{description}</DialogDescription>
          <button type="button" onClick={() => onOpenChange(false)} aria-label="Close" className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200/60">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {open && children}
      </DialogContent>
    </Dialog>
  );
}

function Footer({ onCancel, onSave, saving, disabled, saveLabel = "Save" }) {
  return (
    <div className="flex shrink-0 gap-3 px-6 pb-6 pt-3">
      <button type="button" onClick={onCancel} disabled={saving} className="h-12 flex-1 rounded-xl border border-border text-base font-semibold hover:bg-muted">
        Cancel
      </button>
      <button type="button" onClick={onSave} disabled={saving || disabled} className={cn(primary, "flex-1")}>
        {saving ? "Saving…" : saveLabel}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- group

function GroupForm({ group, onOpenChange }) {
  const router = useRouter();
  const [name, setName] = useState(group?.name ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save() {
    setError("");
    startTransition(async () => {
      try {
        const res = group ? await editGroup(group.id, name) : await addGroup(name);
        if (!res?.ok) {
          setError(res?.fieldErrors?.name ?? "");
          if (!res?.fieldErrors) toast.error(res?.error ?? "Could not save.");
          return;
        }
        toast.success(group ? "Group renamed" : "Group added");
        onOpenChange(false);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <>
      <div className="px-6 pb-4 pt-2">
        <label htmlFor="group-name" className={labelClass}>
          <span className="text-destructive">* </span>Name
        </label>
        <div className="relative mt-2">
          <input
            id="group-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX}
            placeholder="Add a channel group name…"
            aria-invalid={Boolean(error)}
            onKeyDown={(e) => e.key === "Enter" && name.trim() && save()}
            className={cn(field, "pr-16")}
          />
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {name.length} / {NAME_MAX}
          </span>
        </div>
        {error && <p role="alert" className="mt-1.5 text-sm text-destructive">{error}</p>}
      </div>
      <Footer onCancel={() => onOpenChange(false)} onSave={save} saving={pending} disabled={!name.trim()} />
    </>
  );
}

export function GroupDialog({ open, onOpenChange, group }) {
  return (
    <Window open={open} onOpenChange={onOpenChange} title={group ? "Rename channel group" : "Add channel group"} description="A heading in the community menu that holds channels.">
      <GroupForm group={group} onOpenChange={onOpenChange} />
    </Window>
  );
}

// ---------------------------------------------------------------- channel

const radio = (on) => cn("flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition", on ? "border-brand-600 bg-brand-50" : "border-border hover:bg-slate-50");
const dot = (on) => cn("mt-0.5 h-4 w-4 shrink-0 rounded-full border-2", on ? "border-brand-600 bg-brand-600 ring-2 ring-inset ring-white" : "border-slate-400");

function Tick({ on }) {
  return (
    <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded border", on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-background")}>
      {on && <Check className="h-3.5 w-3.5" aria-hidden />}
    </span>
  );
}

// Who belongs: every student, or the students of the courses ticked here.
function Members({ courses, value, onChange, error }) {
  const [query, setQuery] = useState("");
  const toggle = (id) => {
    const next = new Set(value.courseIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange({ ...value, courseIds: next });
  };
  const shown = courses.filter((c) => c.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="space-y-3">
      <button type="button" onClick={() => onChange({ ...value, all: true })} className={radio(value.all)} aria-pressed={value.all}>
        <span className={dot(value.all)} />
        <span>
          <span className="block text-[15px] font-semibold">Every student</span>
          <span className="block text-sm text-muted-foreground">Anyone who has bought from you.</span>
        </span>
      </button>
      <button type="button" onClick={() => onChange({ ...value, all: false })} className={radio(!value.all)} aria-pressed={!value.all}>
        <span className={dot(!value.all)} />
        <span>
          <span className="block text-[15px] font-semibold">Chosen courses</span>
          <span className="block text-sm text-muted-foreground">Only the students of the courses you pick below.</span>
        </span>
      </button>

      {!value.all && (
        <div className="rounded-xl border border-border p-3">
          {courses.length > 5 && (
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search courses…" aria-label="Search courses" className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/50" />
            </div>
          )}
          {courses.length === 0 ? (
            <p className="px-1 py-4 text-center text-sm text-muted-foreground">You have no courses yet.</p>
          ) : shown.length === 0 ? (
            <p className="px-1 py-4 text-center text-sm text-muted-foreground">No course found.</p>
          ) : (
            <ul className="max-h-56 overflow-y-auto">
              {shown.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => toggle(c.id)} aria-pressed={value.courseIds.has(c.id)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-[15px] hover:bg-muted">
                    <Tick on={value.courseIds.has(c.id)} />
                    <span className="min-w-0 flex-1 truncate">{c.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 px-1 text-sm text-muted-foreground">
            {value.courseIds.size} {value.courseIds.size === 1 ? "course" : "courses"} chosen
          </p>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

// One feature of a channel with its on/off switch.
function FeatureRow({ title, text, on, onToggle }) {
  return (
    <div className="flex items-center gap-4 rounded-xl bg-muted px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`${title} on or off`}
        onClick={onToggle}
        className={cn("relative h-7 w-12 shrink-0 rounded-full outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50", on ? "bg-brand-600" : "bg-slate-300")}
      >
        <span className={cn("absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform", on && "translate-x-5")} />
      </button>
    </div>
  );
}

// `channel` is null for a new channel, otherwise { id, name, emoji, visibility, groupId, audience: { all, courseIds, userIds } }.
function ChannelForm({ channel, groups, courses, onOpenChange, defaultGroupId }) {
  const router = useRouter();
  // Channels made before pictures could be uploaded may still have an emoji; it stays until a picture is added.
  const emoji = channel?.emoji ?? "";
  const [name, setName] = useState(channel?.name ?? "");
  const [groupId, setGroupId] = useState(channel?.groupId || defaultGroupId || "");
  const [members, setMembers] = useState({
    all: channel?.audience?.all ?? true,
    courseIds: new Set(channel?.audience?.courseIds ?? []),
  });
  const [visibility, setVisibility] = useState(channel?.visibility ?? "HIDDEN");
  // What the channel has: a feed of posts, a live chat, or both.
  const [feedOn, setFeedOn] = useState(channel?.feedOn ?? true);
  const [messagesOn, setMessagesOn] = useState(channel?.messagesOn ?? false);
  const [studentsCanWrite, setStudentsCanWrite] = useState(channel?.studentsCanWrite ?? true);
  const [errors, setErrors] = useState({});
  const [pending, startTransition] = useTransition();
  // The picture: the saved one, or a new one just chosen (made smaller first), or none.
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(channel?.imageUrl ?? null);
  const [removeImage, setRemoveImage] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const fileRef = useRef(null);
  const objectUrl = useRef(null);
  useEffect(() => () => objectUrl.current && URL.revokeObjectURL(objectUrl.current), []);

  async function pick(e) {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    setPreparing(true);
    try {
      const small = await shrinkImage(chosen);
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = URL.createObjectURL(small);
      setFile(small);
      setPreview(objectUrl.current);
      setRemoveImage(false);
      setErrors((x) => ({ ...x, image: undefined }));
    } catch {
      setErrors((x) => ({ ...x, image: "Could not use this picture. Try another one." }));
    }
    setPreparing(false);
  }

  function clearImage() {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setFile(null);
    setPreview(null);
    setRemoveImage(true);
  }

  function save() {
    setErrors({});
    const fd = new FormData();
    fd.set("id", channel?.id ?? "");
    fd.set("name", name);
    fd.set("emoji", emoji);
    fd.set("groupId", groupId);
    fd.set("visibility", visibility);
    fd.set("feedOn", feedOn ? "1" : "0");
    fd.set("messagesOn", messagesOn ? "1" : "0");
    fd.set("studentsCanWrite", studentsCanWrite ? "1" : "0");
    fd.set("audience", members.all ? "all" : "courses");
    fd.set("courseIds", JSON.stringify([...members.courseIds]));
    if (file) fd.set("image", file);
    if (removeImage) fd.set("removeImage", "1");
    startTransition(async () => {
      try {
        const res = await saveChannel(fd);
        if (!res?.ok) {
          setErrors(res?.fieldErrors ?? {});
          if (!res?.fieldErrors) toast.error(res?.error ?? "Could not save the channel.");
          return;
        }
        toast.success(channel ? "Channel saved" : "Channel created");
        onOpenChange(false);
        router.refresh();
        if (!channel && res.id) router.push(`/dashboard/community/c/${res.id}`);
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 pb-4 pt-2">
        <div className="flex items-start gap-4">
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={preparing}
              aria-label={preview ? "Change the channel picture" : "Add a channel picture"}
              title={preview ? "Change picture" : "Add a picture"}
              className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-muted text-slate-400 transition hover:bg-slate-200/60 disabled:opacity-60"
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="" className="h-full w-full object-cover" />
              ) : emoji ? (
                <span className="text-5xl leading-none" aria-hidden>
                  {emoji}
                </span>
              ) : (
                <ImageIcon className="h-9 w-9" aria-hidden />
              )}
            </button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} className="sr-only" />
            {preview && (
              <button type="button" onClick={clearImage} className="mt-1.5 w-24 text-center text-sm font-medium text-muted-foreground hover:text-destructive">
                Remove
              </button>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <label htmlFor="channel-name" className={labelClass}>
              <span className="text-destructive">* </span>Channel name
            </label>
            <div className="relative mt-2">
              <input id="channel-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="Add a channel name…" aria-invalid={Boolean(errors.name)} className={cn(field, "pr-16")} />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                {name.length} / {NAME_MAX}
              </span>
            </div>
            {errors.name && <p role="alert" className="mt-1.5 text-sm text-destructive">{errors.name}</p>}
            {errors.image && <p role="alert" className="mt-1.5 text-sm text-destructive">{errors.image}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="channel-group" className={labelClass}>
            <span className="text-destructive">* </span>Channel group
          </label>
          <select id="channel-group" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-invalid={Boolean(errors.group)} className={cn(field, "mt-2 appearance-auto")}>
            <option value="" disabled>
              Choose a group
            </option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          {errors.group && <p role="alert" className="mt-1.5 text-sm text-destructive">{errors.group}</p>}
        </div>

        <div>
          <p className={cn(labelClass, "mb-2")}>Channel features</p>
          <div className="space-y-2">
            <FeatureRow title="Feed" text="Share posts, pictures and updates with the channel." on={feedOn} onToggle={() => setFeedOn((v) => !v)} />
            <FeatureRow title="Messages" text="A live chat for the channel, with pictures and files." on={messagesOn} onToggle={() => setMessagesOn((v) => !v)} />
            {messagesOn && (
              <button type="button" role="checkbox" aria-checked={studentsCanWrite} onClick={() => setStudentsCanWrite((v) => !v)} className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left hover:bg-muted">
                <Tick on={studentsCanWrite} />
                <span className="text-[15px]">Students can write in the chat <span className="text-muted-foreground">(otherwise only you can)</span></span>
              </button>
            )}
          </div>
          {!feedOn && !messagesOn && <p role="alert" className="mt-2 text-sm text-destructive">Turn on the feed, the chat, or both.</p>}
        </div>

        <div>
          <p className={cn(labelClass, "mb-2")}>Who is in this channel</p>
          <Members courses={courses} value={members} onChange={setMembers} error={errors.audience} />
        </div>

        <div>
          <label htmlFor="channel-visibility" className={labelClass}>
            Channel visibility
          </label>
          <select id="channel-visibility" value={visibility} onChange={(e) => setVisibility(e.target.value)} className={cn(field, "mt-2 appearance-auto")}>
            <option value="HIDDEN">Hidden</option>
            <option value="VISIBLE">Visible to its members</option>
          </select>
          <p className="mt-2 text-sm text-muted-foreground">
            {visibility === "HIDDEN"
              ? "A hidden channel is only for you while you set it up. Make it visible when you are ready."
              : "The people chosen above can see this channel and its posts."}
          </p>
        </div>
      </div>
      <Footer onCancel={() => onOpenChange(false)} onSave={save} saving={pending} disabled={!name.trim() || !groupId || preparing || (!feedOn && !messagesOn)} saveLabel={channel ? "Save" : "Create"} />
    </>
  );
}

export function ChannelDialog({ open, onOpenChange, channel, groups, courses, defaultGroupId }) {
  return (
    <Window open={open} onOpenChange={onOpenChange} title={channel ? "Edit channel" : "Create channel"} description="A feed of its own for some of your students." wide>
      <ChannelForm channel={channel} groups={groups} courses={courses} onOpenChange={onOpenChange} defaultGroupId={defaultGroupId} />
    </Window>
  );
}
