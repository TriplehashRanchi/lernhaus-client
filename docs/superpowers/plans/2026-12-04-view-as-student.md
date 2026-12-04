# View as Student Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A creator can open any of their own courses as a read-only student view from the dashboard.

**Architecture:** A preview loader returns the same shape as `loadLearning` but checks course ownership
instead of enrollment and opens everything. The student course page and lesson page are split into
shared components (`CourseOverview`, `LessonPlayer`) that take an `hrefBase` and a `preview` flag; the
student pages and new dashboard preview pages both render them.

**Tech Stack:** Next.js 16 (App Router, `cacheComponents: true`), React Server Components, Prisma, Vitest
against a throwaway Postgres.

**Spec:** `docs/superpowers/specs/2026-12-04-view-as-student-design.md`

## Global Constraints

- Next 16 differs from older versions: read `node_modules/next/dist/docs/` for anything about layouts,
  `loading.js`, `params` or `connection()` before writing route files. Mirror the existing pages' pattern:
  an `async` inner component that awaits `connection()` and the guard, wrapped in `<Suspense fallback={<FullPageSpinner />}>`.
- `/learn` behaviour must not change: same access rule (enrollment + published), same markup, same QnA tab.
- Preview access: `requireCreator(path)` then `course.creatorId === creator.id`; otherwise `notFound()`. Any course status.
- Preview never writes: no `setLessonComplete`, no progress, no points, no QnA.
- Preview bar copy: "Student preview" and a link "Back to editor" to `/dashboard/courses/[id]`.
- Entry point label: "View as student".

## Review Focus

- A creator opening another creator's course id in preview → not found (Task 1 test).
- A draft or archived course → preview still works (Task 1 test).
- A drip course (any `dripType`) → every lesson open in preview (Task 1 test).
- A course with zero sections or an empty section → overview renders, no "Start" button, no crash (Task 1 test: `next` is null).
- A video lesson that ends in preview → nothing is saved (`VideoFrame` already tolerates no progress context; Task 2 keeps `LessonProgressProvider` out of the preview tree — check by hand in Task 3).

---

### Task 1: Preview loader

**Files:**
- Modify: `src/lib/learn.js`
- Test: `tests/rules/preview.test.js`

**Interfaces:**
- Produces: `loadPreview(creatorId: string, courseId: string) => Promise<null | { course, sections, flat, total, doneCount, next }>`
  — same shape as `loadLearning`. `course` includes `creator: { displayName }` and `modules` like `loadLearning`.
  Every `sections[i].access` is `{ unlocked: true }`; every lesson has `done: false, locked: false`;
  `doneCount` is 0; `next` is the first lesson or `null`.

- [ ] **Step 1: Write the failing tests** in `tests/rules/preview.test.js` (use `resetDb`, `makeCreator` from `../helpers/factory.js`, `beforeEach(() => resetDb())`, `afterAll(() => db.$disconnect())`, like `tests/rules/qna.test.js`):

```js
it("opens every lesson of the creator's own course, drafts and drip included", async () => {
  const { creator } = await makeCreator();
  const course = await db.course.create({ data: { creatorId: creator.id, slug: "p", title: "P", status: "DRAFT", dripType: "COMPLETION" } });
  for (const [position, title] of ["One", "Two"].entries()) {
    await db.module.create({ data: { courseId: course.id, title, position, lessons: { create: [{ title: `${title} lesson`, position: 0, type: "TEXT" }] } } });
  }
  const data = await loadPreview(creator.id, course.id);
  expect(data.total).toBe(2);
  expect(data.doneCount).toBe(0);
  expect(data.sections.map((s) => s.access.unlocked)).toEqual([true, true]);
  expect(data.flat.every((l) => !l.locked && !l.done)).toBe(true);
  expect(data.next.title).toBe("One lesson");
  expect(data.course.creator.displayName).toBe(creator.displayName);
});

it("works for an archived course", /* status: "ARCHIVED" → not null */);
it("returns null for another creator's course", /* second makeCreator → loadPreview(other.id, course.id) === null */);
it("returns null for an unknown course id", /* loadPreview(creator.id, "nope") === null */);
it("has no next lesson when the course is empty", /* no modules → total 0, next null, sections [] */);
```

- [ ] **Step 2: Run** `npx vitest run tests/rules/preview.test.js` — expected: FAIL, `loadPreview` is not exported.

- [ ] **Step 3: Implement `loadPreview`** in `src/lib/learn.js`. Query `db.course.findFirst({ where: { id: courseId, creatorId } })` with the same `include` as `loadLearning`; pull that include into a shared `const courseInclude` so both use one definition.

- [ ] **Step 4: Run** `npx vitest run tests/rules/preview.test.js` — expected: 5 passed.

- [ ] **Step 5: Commit** — `git add src/lib/learn.js tests/rules/preview.test.js && git commit -m "Preview: load a creator's own course with every lesson open"`

---

### Task 2: Shared student components with a preview mode

Split the student pages into components both areas can render. No visible change on `/learn`.

**Files:**
- Modify: `src/components/learn/curriculum.js` — `CourseContentPanel`, `SectionList`, `Curriculum` take `hrefBase` (default `` `/learn/${courseId}` ``); lesson links become `` `${hrefBase}/${l.id}` ``.
- Modify: `src/components/learn/lesson-tabs.js` — `LessonTabs` takes `showQna = true`; when false the QnA tab is not in `tabs` and the initial tab falls back to `"description"`.
- Modify: `src/components/learn/complete-button.js` — add `export function PreviewCompleteButton()`: same look as the not-done button, `disabled`, `title="Not saved in preview"`, no hook.
- Create: `src/components/learn/course-overview.js` — `export function CourseOverview({ data, certificate, hrefBase, preview })`: the JSX of `Outline` in `src/app/learn/(shell)/[courseId]/page.js` (hero, certificate card, curriculum, about). In preview: no progress bar, CTA always "Start learning" to `next`, no certificate card.
- Create: `src/components/learn/lesson-player.js` — `export async function LessonPlayer({ data, entry, hrefBase, preview })`: everything `Player` in `src/app/learn/[courseId]/[lessonId]/page.js` renders after `load()`, including the DB reads for the lesson, attachment count and description. When `preview` is true: no `LessonProgressProvider` wrapper, `action={<PreviewCompleteButton />}`, `showQna={false}`; otherwise exactly today's tree.
- Modify: `src/app/learn/(shell)/[courseId]/page.js` and `src/app/learn/[courseId]/[lessonId]/page.js` — keep their `load`, metadata and guards; render `CourseOverview` / `LessonPlayer` with `hrefBase={`/learn/${courseId}`}` and `preview={false}`.

**Interfaces:**
- Consumes: the `loadLearning` / `loadPreview` shape (Task 1).
- Produces: `CourseOverview({ data, certificate, hrefBase, preview })`, `LessonPlayer({ data, entry, hrefBase, preview })`, `PreviewCompleteButton()`, `hrefBase` on `Curriculum` and `CourseContentPanel`, `showQna` on `LessonTabs`.

- [ ] **Step 1: Make the changes above.**
- [ ] **Step 2: Run** `npm run lint` — expected: no errors. Run `npm test` — expected: all pass.
- [ ] **Step 3: Check by hand** (`npm run dev`, a student account with an enrolled course): `/learn/[courseId]` and a lesson look and behave as before — links, Mark as complete, QnA tab, certificate card.
- [ ] **Step 4: Commit** — `git commit -m "Learn: split course overview and lesson player into shared components"`

---

### Task 3: Preview pages and entry points

**Files:**
- Create: `src/components/courses/preview-bar.js` — `export function PreviewBar({ courseId })`: a sticky top bar the same height as the student top bar (`h-[72px]` plus a bottom border, so the lesson layout's `lg:top-[73px]` still fits), with an eye icon and "Student preview" on the left and a "Back to editor" link to `/dashboard/courses/${courseId}` on the right.
- Create: `src/app/dashboard/(editor)/courses/[id]/preview/layout.js` — `bg-surface min-h-screen flex flex-col`, `PreviewBar`, then children.
- Create: `src/app/dashboard/(editor)/courses/[id]/preview/page.js` — loads with `requireCreator(`/dashboard/courses/${id}/preview`)` + `loadPreview`; `notFound()` when null; renders `CourseOverview` with `hrefBase={`/dashboard/courses/${id}/preview`}`, `preview`, `certificate={null}` inside the same padded `main` the student shell uses (`px-4 py-6 sm:px-8 sm:py-8`). Metadata title: `` `Preview · ${course.title}` ``.
- Create: `src/app/dashboard/(editor)/courses/[id]/preview/[lessonId]/page.js` — same guard; the lesson must be in `data.flat` or `notFound()`; renders `LessonPlayer` with the preview `hrefBase` and `preview`.
- Create: `src/app/dashboard/(editor)/courses/[id]/preview/loading.js` — `FullPageSpinner`, like `src/app/dashboard/(editor)/courses/[id]/loading.js`.
- Modify: `src/components/courses/course-editor.js` — in the header, before the status badge, a `Link` styled `buttonVariants({ variant: "outline", size: "lg" })` with an `Eye` icon, "View as student", to `/dashboard/courses/${course.id}/preview`.
- Modify: `src/components/courses/course-row-actions.js` — first item in `CourseMenu`: `<DropdownMenuItem render={<Link href={`/dashboard/courses/${id}/preview`} />}><Eye aria-hidden /> View as student</DropdownMenuItem>` (the `render` + `Link` pattern used in `src/components/dashboard/topbar.js`).

**Interfaces:**
- Consumes: `loadPreview` (Task 1); `CourseOverview`, `LessonPlayer` (Task 2).

- [ ] **Step 1: Make the changes above.**
- [ ] **Step 2: Run** `npm run lint` and `npm test` — expected: clean, all pass. Run `npm run build` — expected: succeeds with no prerender errors for the new routes.
- [ ] **Step 3: Check by hand** as a creator: from the editor header and the course row menu, open a draft course with a drip schedule; every lesson opens; video, text and file lessons render; the Mark as complete button is greyed out; there is no QnA tab; letting a video end saves nothing (no toast, the tick stays empty after reload); "Back to editor" returns to the editor. Opening another creator's course id shows not found.
- [ ] **Step 4: Commit** — `git commit -m "Courses: view a course as a student from the editor"`
