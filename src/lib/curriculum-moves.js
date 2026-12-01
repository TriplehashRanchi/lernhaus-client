// Pure helpers for dragging a course's sections and chapters. `sections` is the list the editor shows:
// [{ id, lessons: [{ id }] }]. None of them changes the list it is given.

function moved(list, from, to) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export const sectionOf = (sections, lessonId) => sections.find((s) => s.lessons.some((l) => l.id === lessonId));

export function moveSectionTo(sections, activeId, overId) {
  const from = sections.findIndex((s) => s.id === activeId);
  const to = sections.findIndex((s) => s.id === overId);
  return from < 0 || to < 0 || from === to ? sections : moved(sections, from, to);
}

// Puts a chapter where `overId` is. `overId` is another chapter, or a section (its end). `after` says
// the chapter arrives from above that other chapter, so it goes below it when it changes section.
export function moveChapterTo(sections, lessonId, overId, after = false) {
  const source = sectionOf(sections, lessonId);
  const target = sectionOf(sections, overId) ?? sections.find((s) => s.id === overId);
  if (!source || !target || lessonId === overId) return sections;
  const from = source.lessons.findIndex((l) => l.id === lessonId);
  const overAt = target.lessons.findIndex((l) => l.id === overId);

  if (source.id === target.id) {
    const to = overAt < 0 ? source.lessons.length - 1 : overAt;
    return from === to ? sections : sections.map((s) => (s.id === source.id ? { ...s, lessons: moved(s.lessons, from, to) } : s));
  }
  const chapter = source.lessons[from];
  const to = overAt < 0 ? target.lessons.length : overAt + (after ? 1 : 0);
  return sections.map((s) => {
    if (s.id === source.id) return { ...s, lessons: s.lessons.filter((l) => l.id !== lessonId) };
    if (s.id === target.id) return { ...s, lessons: [...s.lessons.slice(0, to), chapter, ...s.lessons.slice(to)] };
    return s;
  });
}

// What is sent to the server.
export const layoutOf = (sections) => sections.map((s) => ({ id: s.id, lessonIds: s.lessons.map((l) => l.id) }));

export const sameLayout = (a, b) => JSON.stringify(layoutOf(a)) === JSON.stringify(layoutOf(b));
