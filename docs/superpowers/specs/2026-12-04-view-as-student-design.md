# View as student: design

Status: approved 2026-12-04 · Size: small change

## Intent
A creator wants to see a course the way a student sees it (player, curriculum, lesson content) without
buying it or making a second account. Today they can't: `requireLearner` sends creators away from `/learn`,
and `loadLearning` needs an enrollment and a published course.

## Goals
- From the course editor, open a student-style view of any of the creator's own courses, drafts included.
- Reuse the existing student components so the preview matches what students really see.

## Non-goals
- Saving anything: no progress, no points, no completion, no certificates.
- Q&A, community, the student home (`/learn`) and the achievement pages.
- Simulating drip schedules (every lesson is open in preview).

## Anti-goals
- Weakening the one-account-one-role rule or the enrollment check on the real `/learn` pages.
- A creator seeing another creator's course.

## Approaches
- **Preview pages inside the dashboard (chosen).** New routes under `/dashboard/courses/[id]/preview`,
  guarded by `requireCreator` plus course ownership, rendering the existing learn components. Keeps
  `/learn` untouched.
- Copy the whole `/learn` area to the creator side: rejected. It's built around enrollments, progress and
  one role per account, so most of it would need stubbing out.
- Let creators into `/learn` with a fake enrollment: rejected. It breaks the role rule and writes fake rows.

## Design
- Routes: `/dashboard/courses/[id]/preview` (course overview + curriculum, "Start" opens the first lesson)
  and `/dashboard/courses/[id]/preview/[lessonId]` (the lesson player).
- Access: `requireCreator`, then the course must belong to that creator; otherwise not found. Any status.
- Content: every section and lesson open, drip ignored. Lesson media, text, description and attachments
  render as for students.
- Read-only: "Mark complete" is shown disabled; no Q&A tab; no progress bar values (0 / nothing done).
- Frame: a thin top bar, "Student preview", with "Back to editor" linking to `/dashboard/courses/[id]`.
- Entry points: a "View as student" button in the course editor header and in the course row menu on
  `/dashboard/courses`.

## Left to the builder
- How to share code with `loadLearning` (a preview loader that builds the same shape without enrollment).
- Whether learn components need a `preview` prop or small wrappers to disable actions and hide Q&A.
