"use client";

import { useId, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BookOpen, ChevronDown, GalleryHorizontal, GripVertical, Plus, Rows3, Trash2 } from "lucide-react";
import { DEFAULT_TITLE, GROUP_TITLE_MAX, MAX_GROUPS } from "@/lib/storefront-sections";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";

// The rows of the storefront, top to bottom: the default row with every offer, and any named groups of chosen
// offers. Each can be dragged, shown or hidden; groups can also be renamed, filled and deleted. Nothing is saved
// until the editor's Save button is pressed.

const grip =
  "flex h-9 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-slate-400 outline-none hover:bg-muted hover:text-slate-700 focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing";

function Switch({ on, onClick, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40",
        on ? "bg-primary" : "bg-slate-300"
      )}
    >
      <span className={cn("absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform", on && "translate-x-5")} />
    </button>
  );
}

// One offer in a group's list: a grip to drag it by, and a switch for whether it is in the group.
function GroupOfferRow({ offer, on, onToggle }) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: offer.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex items-center gap-3 rounded-xl bg-background p-3 shadow-[0_1px_6px_rgba(0,0,0,0.1)] sm:gap-4 sm:p-4", isDragging && "relative z-10 shadow-[0_8px_24px_rgba(0,0,0,0.18)]")}
    >
      <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Move ${offer.title}`} className={grip}>
        <GripVertical className="h-5 w-5" aria-hidden />
      </button>
      <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-brand-50 text-brand-600/60">
        {offer.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={offer.coverUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <BookOpen className="h-5 w-5" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{offer.title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{offer.type === "FREE" ? "Free" : formatInr(offer.priceInr)}</p>
      </div>
      <Switch on={on} onClick={onToggle} label={`Show ${offer.title} in this group`} />
    </li>
  );
}

// The offers of one group: every published offer in one list, dragged into the order this group should show them, each
// with a switch for whether it is in the group. Switching one on or off does not move it.
function GroupOffers({ section, offers, onChange }) {
  const dndId = useId();
  const sensors = useSensors(
    // A few pixels of movement start a drag, so a plain click on a grip does nothing.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  // The list's own order: the offers already in the group first (in their order), then the rest.
  const [order, setOrder] = useState(() => [...section.offerIds, ...offers.map((o) => o.id).filter((id) => !section.offerIds.includes(id))]);
  const byId = new Map(offers.map((o) => [o.id, o]));
  const rows = order.map((id) => byId.get(id)).filter(Boolean);
  const chosen = new Set(section.offerIds);

  // What the group holds is the switched-on offers, in the list's order.
  function save(nextOrder, nextChosen) {
    setOrder(nextOrder);
    onChange(nextOrder.filter((id) => nextChosen.has(id) && byId.has(id)));
  }

  function toggle(id) {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    save(order, next);
  }

  function onDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    save(arrayMove(order, order.indexOf(active.id), order.indexOf(over.id)), chosen);
  }

  return (
    <div className="mt-4 border-t border-border pt-4">
      {rows.length === 0 ? (
        <p className="rounded-lg bg-muted px-3 py-4 text-center text-sm text-muted-foreground">You have no published offers yet.</p>
      ) : (
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            <ul className="space-y-3 p-1">
              {rows.map((offer) => (
                <GroupOfferRow key={offer.id} offer={offer} on={chosen.has(offer.id)} onToggle={() => toggle(offer.id)} />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}

// How the offers of a row are laid out: cards in a row that scrolls sideways, or one offer per line.
function LayoutChoice({ value, onChange }) {
  const options = [
    { id: "CARDS", label: "Cards", Icon: GalleryHorizontal },
    { id: "LIST", label: "List", Icon: Rows3 },
  ];
  return (
    <div role="radiogroup" aria-label="Layout" className="flex shrink-0 rounded-lg bg-muted p-1">
      {options.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          aria-label={label}
          title={label}
          onClick={() => onChange(id)}
          className={cn(
            "flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50",
            value === id ? "bg-background text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.12)]" : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}

// One row of the page.
function SectionCard({ section, offers, allSummary, allPanel, onPatch, onDelete }) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: section.key });
  const [open, setOpen] = useState(false);
  const isAll = section.kind === "ALL_OFFERS";

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("rounded-xl bg-background p-3 shadow-[0_1px_6px_rgba(0,0,0,0.1)] sm:p-4", isDragging && "relative z-10 shadow-[0_8px_24px_rgba(0,0,0,0.18)]")}
    >
      <div className="flex items-center gap-3">
        <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Move ${section.title || "section"}`} className={grip}>
          <GripVertical className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <input
            value={section.title}
            onChange={(e) => onPatch({ title: e.target.value })}
            maxLength={GROUP_TITLE_MAX}
            placeholder={isAll ? DEFAULT_TITLE : "Group name, for example Beginner courses"}
            aria-label={isAll ? "Name of the all offers row" : "Group name"}
            className="h-10 w-full rounded-lg border border-transparent bg-transparent px-2 text-base font-semibold outline-none hover:border-border focus:border-ring focus:ring-3 focus:ring-ring/50"
          />
          <p className="px-2 text-sm text-muted-foreground">
            {isAll ? allSummary : `${section.offerIds.length} ${section.offerIds.length === 1 ? "offer" : "offers"} you chose`}
          </p>
        </div>
        {(
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex h-9 items-center gap-1 rounded-lg px-3 text-sm font-medium hover:bg-muted"
          >
            {isAll ? "Manage offers" : "Offers"}
            <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} aria-hidden />
          </button>
        )}
        <LayoutChoice value={section.layout} onChange={(layout) => onPatch({ layout })} />
        <Switch on={section.visible} onClick={() => onPatch({ visible: !section.visible })} label={`Show ${section.title || "this section"} on your storefront`} />
        {!isAll && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${section.title || "group"}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-muted hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {isAll && open && <div className="mt-4 border-t border-border pt-4">{allPanel}</div>}
      {!isAll && open && <GroupOffers section={section} offers={offers} onChange={(offerIds) => onPatch({ offerIds })} />}
    </li>
  );
}

// `offers` are the published offers a group can hold. `sections` and `onChange` are the list and its setter.
export function SectionsEditor({ sections, onChange, offers, allSummary, allPanel }) {
  const dndId = useId();
  const sensors = useSensors(
    // A few pixels of movement start a drag, so a plain click on a grip does nothing.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const groups = sections.filter((s) => s.kind === "OFFERS_GROUP").length;

  function patch(key, change) {
    onChange(sections.map((s) => (s.key === key ? { ...s, ...change } : s)));
  }

  function add() {
    onChange([...sections, { key: crypto.randomUUID(), kind: "OFFERS_GROUP", title: "", visible: true, layout: "CARDS", offerIds: [] }]);
  }

  function onDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    const from = sections.findIndex((s) => s.key === active.id);
    const to = sections.findIndex((s) => s.key === over.id);
    onChange(arrayMove(sections, from, to));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Offers on your storefront</h2>
          <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
            The first row shows all your offers. Open it with Manage offers to choose which are shown and in what order. Add a group to show chosen offers
            under your own heading, such as &ldquo;Beginner courses&rdquo;. Drag the rows to reorder them, and switch a row off to hide it.
          </p>
        </div>
        <button
          type="button"
          onClick={add}
          disabled={groups >= MAX_GROUPS}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add group
        </button>
      </div>

      <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={sections.map((s) => s.key)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-3 p-1">
            {sections.map((section) => (
              <SectionCard
                key={section.key}
                section={section}
                offers={offers}
                allSummary={allSummary}
                allPanel={allPanel}
                onPatch={(change) => patch(section.key, change)}
                onDelete={() => onChange(sections.filter((s) => s.key !== section.key))}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
    </div>
  );
}
