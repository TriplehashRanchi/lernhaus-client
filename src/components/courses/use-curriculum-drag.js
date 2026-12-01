"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { KeyboardSensor, MeasuringStrategy, PointerSensor, closestCenter, pointerWithin, rectIntersection, useSensor, useSensors } from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { saveCurriculumOrder } from "@/app/dashboard/courses/actions";
import { layoutOf, moveChapterTo, moveSectionTo, sameLayout, sectionOf } from "@/lib/curriculum-moves";

// Dragging sections and chapters (mouse, touch and keyboard). The new order shows at once and is saved
// behind it; if saving fails the old order comes back.
//   sections  the list to show: the saved one, or the dragged one until the page has caught up
//   active    { id, type: "section" | "chapter" } while something is being dragged
//   context   the settings for <DndContext>
export function useCurriculumDrag(courseId, modules) {
  const router = useRouter();
  const [draft, setDraft] = useState(null);
  const [active, setActive] = useState(null);
  const [, startTransition] = useTransition();
  const dragging = useRef(false);
  const startedFrom = useRef(modules);
  const saves = useRef({ latest: 0, running: 0 });
  const lastOver = useRef(null);
  const changedSection = useRef(false);
  const sections = draft ?? modules;

  const sensors = useSensors(
    // A few pixels of movement start a drag, so a plain click on the handle does nothing.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // What the dragged item is over.
  function collisionDetection(args) {
    const { droppableContainers, droppableRects, pointerCoordinates } = args;

    if (args.active.data.current?.type === "section") {
      const others = droppableContainers.filter((c) => c.data.current?.type === "section");
      if (!pointerCoordinates) return closestCenter({ ...args, droppableContainers: others });
      // The section whose middle is nearest the pointer.
      const distance = (c) => {
        const rect = droppableRects.get(c.id);
        return rect ? Math.abs(rect.top + rect.height / 2 - pointerCoordinates.y) : Infinity;
      };
      const nearest = [...others].sort((a, b) => distance(a) - distance(b))[0];
      return nearest ? [{ id: nearest.id }] : [];
    }

    const within = pointerWithin(args);
    const hits = within.length ? within : rectIntersection(args);
    const isSection = (id) => sections.some((s) => s.id === id);
    let over = (hits.find((h) => !isSection(h.id)) ?? hits[0])?.id;
    if (over !== undefined) {
      // Over a section but between its chapters: take the nearest chapter. An empty section takes it itself.
      const section = sections.find((s) => s.id === over);
      if (section?.lessons.length) {
        const chapters = droppableContainers.filter((c) => section.lessons.some((l) => l.id === c.id));
        over = closestCenter({ ...args, droppableContainers: chapters })[0]?.id ?? over;
      }
      lastOver.current = over;
      return [{ id: over }];
    }
    // Right after a chapter changes section the list shifts under the pointer; stay with it meanwhile.
    if (changedSection.current) lastOver.current = args.active.id;
    return lastOver.current ? [{ id: lastOver.current }] : [];
  }

  async function save(next) {
    setDraft(next);
    const turn = ++saves.current.latest;
    saves.current.running++;
    const res = await saveCurriculumOrder(courseId, layoutOf(next)).catch(() => null);
    saves.current.running--;
    if (!res?.ok) toast.error(res?.error ?? "Network problem. The new order was not saved.");
    if (turn !== saves.current.latest) return; // a newer drag is being saved
    // Swap to the saved order in one step, so nothing jumps back for a moment.
    startTransition(() => {
      if (!dragging.current) setDraft(null);
      router.refresh();
    });
  }

  function finish() {
    dragging.current = false;
    lastOver.current = null;
    setActive(null);
  }

  // Back to how it was before this drag.
  function putBack() {
    finish();
    setDraft(saves.current.running ? startedFrom.current : null);
  }

  function onDragStart({ active: item }) {
    dragging.current = true;
    startedFrom.current = sections;
    setDraft(sections);
    setActive({ id: item.id, type: item.data.current?.type });
  }

  // A chapter moves into another section while it is still being dragged, so that section makes room.
  function onDragOver({ active: item, over }) {
    if (!over || item.data.current?.type !== "chapter") return;
    const source = sectionOf(sections, item.id);
    const target = sectionOf(sections, over.id) ?? sections.find((s) => s.id === over.id);
    if (!source || !target || source.id === target.id) return;
    const rect = item.rect.current.translated;
    const below = Boolean(rect && rect.top > over.rect.top + over.rect.height / 2);
    changedSection.current = true;
    requestAnimationFrame(() => (changedSection.current = false));
    setDraft(moveChapterTo(sections, item.id, over.id, below));
  }

  function onDragEnd({ active: item, over }) {
    if (!over) return putBack();
    const next = item.data.current?.type === "section" ? moveSectionTo(sections, item.id, over.id) : moveChapterTo(sections, item.id, over.id);
    if (sameLayout(next, startedFrom.current)) return putBack();
    finish();
    save(next);
  }

  // What a screen reader says, with titles instead of ids.
  const nameOf = (id) => {
    const section = sections.find((s) => s.id === id);
    if (section) return `section ${section.title}`;
    return `chapter ${sectionOf(sections, id)?.lessons.find((l) => l.id === id)?.title ?? ""}`;
  };
  const announcements = {
    onDragStart: ({ active: a }) => `Picked up ${nameOf(a.id)}.`,
    onDragOver: ({ active: a, over }) => (over ? `${nameOf(a.id)} is over ${nameOf(over.id)}.` : undefined),
    onDragEnd: ({ active: a }) => `Dropped ${nameOf(a.id)}.`,
    onDragCancel: ({ active: a }) => `Moving ${nameOf(a.id)} was cancelled.`,
  };

  return {
    sections,
    active,
    context: {
      id: `curriculum-${courseId}`,
      sensors,
      collisionDetection,
      measuring: { droppable: { strategy: MeasuringStrategy.Always } },
      accessibility: { announcements },
      onDragStart,
      onDragOver,
      onDragEnd,
      onDragCancel: putBack,
    },
  };
}
