import { Lock } from "lucide-react";
import { db } from "@/lib/db";
import { CourseContentPanel, lockText } from "@/components/learn/curriculum";
import { CompleteButton, PreviewCompleteButton } from "@/components/learn/complete-button";
import { LessonAside } from "@/components/learn/lesson-aside";
import { LessonPhoneBar } from "@/components/learn/lesson-phone-bar";
import { LessonTopbar } from "@/components/learn/lesson-topbar";
import { LessonProgressProvider } from "@/components/learn/lesson-progress";
import { LessonTabs } from "@/components/learn/lesson-tabs";
import { LessonAttachments } from "@/components/learn/attachments";
import { LessonMedia, LessonText, hasVideoBand } from "@/components/learn/lesson-view";
import { sanitizeRichText } from "@/lib/rich-text";
import { AssignmentPlayer } from "@/components/assignments/player";
import { cleanQuestions, totalMarks } from "@/lib/assignment-meta";

// One lesson as a student sees it: the media or text, the tabs under it, and the course contents beside it.
// `data` is what loadLearning (or loadPreview) returns and `entry` the lesson in data.flat; the page has
// already checked who may open it. Lesson links start with `hrefBase`. In the creator's `preview` nothing is
// saved: the complete button is greyed out. The QnA tab shows, so the creator sees the real questions.
export async function LessonPlayer({ data, entry, hrefBase, preview = false }) {
  const { course, sections } = data;
  const section = sections.find((s) => s.id === entry.sectionId);

  // The content of a closed lesson is never read from the database.
  const lesson = entry.locked ? null : await db.lesson.findUnique({ where: { id: entry.id } });
  const band = lesson && hasVideoBand(lesson);
  const isText = lesson?.type === "TEXT";
  const assignment = lesson?.type === "ASSIGNMENT" ? await db.assignment.findUnique({ where: { lessonId: lesson.id } }) : null;
  // Where "Skip assignment" goes: the next lesson that is open.
  const next = data.flat.slice(data.flat.findIndex((l) => l.id === entry.id) + 1).find((l) => !l.locked);
  // The creator's preview shows the draft too, without saying which answers are right.
  let trial = null;
  if (preview && assignment) {
    const questions = cleanQuestions(assignment.questions).map((q) => ({ ...q, options: q.options.map(({ id, text, image }) => ({ id, text, image })) }));
    const { description, passPercent, timeLimitMin } = assignment;
    trial = { description, passPercent, timeLimitMin, questions, count: questions.length, total: totalMarks(questions) };
  }
  const resourceCount = lesson ? await db.lessonAttachment.count({ where: { lessonId: lesson.id } }) : 0;
  // Cleaned again on the way out, like all text written in the editor.
  const description = lesson?.description ? sanitizeRichText(lesson.description) : "";

  // The lesson itself. On a large screen it takes the height left above the bar, so the media fits
  // on the first screen (long text scrolls inside its own area); the tabs are reached by scrolling.
  let middle;
  if (!lesson) {
    middle = (
      <div className="px-4 py-4 sm:px-8 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <div role="status" className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <Lock className="mx-auto h-6 w-6 text-slate-400" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">This lesson is not open yet</h2>
          <p className="mt-1 text-sm text-slate-500">{section ? lockText(section.access) : ""}</p>
        </div>
      </div>
    );
  } else if (assignment) {
    middle = (
      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <div className="mx-auto flex max-w-5xl flex-col justify-center px-4 py-4 sm:px-8 lg:min-h-full">
          <AssignmentPlayer key={lesson.id} lessonId={lesson.id} title={entry.title} skipHref={next ? `${hrefBase}/${next.id}` : null} preview={trial} />
        </div>
      </div>
    );
  } else if (isText) {
    middle = (
      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <div className="mx-auto max-w-4xl px-4 py-4 sm:px-8">
          <LessonText lesson={lesson} />
        </div>
      </div>
    );
  } else if (band) {
    middle = (
      <div className="flex justify-center bg-slate-950 lg:min-h-0 lg:flex-1">
        <LessonMedia lesson={lesson} />
      </div>
    );
  } else {
    middle = (
      <div className="px-4 py-4 sm:px-8 lg:min-h-0 lg:flex-1">
        <div className="mx-auto flex w-full max-w-5xl justify-center lg:h-full lg:items-center">
          <LessonMedia lesson={lesson} />
        </div>
      </div>
    );
  }

  // The lesson before and after this one, for the bar at the bottom of a phone.
  const at = data.flat.findIndex((l) => l.id === entry.id);
  const prevLesson = at > 0 ? data.flat[at - 1] : null;
  const nextLesson = at >= 0 ? data.flat[at + 1] ?? null : null;
  const completeAction = !lesson || assignment?.published ? null : preview ? <PreviewCompleteButton /> : <CompleteButton />;

  const body = (
    <div className="flex flex-1 flex-col bg-surface lg:fixed lg:inset-x-0 lg:bottom-0 lg:top-[73px] lg:flex-none lg:flex-row lg:overflow-hidden">
      {/* Scrolls down to the tabs without showing a scrollbar between the lesson and the course list. */}
      <main className="flex min-w-0 flex-1 flex-col max-sm:pb-20 [scrollbar-width:none] lg:min-h-0 lg:overflow-y-auto [&::-webkit-scrollbar]:hidden">
        <article aria-label="Lesson" className={`flex shrink-0 flex-col ${lesson ? "lg:h-[calc(100%-4.25rem)]" : "lg:h-full"}`}>
          {middle}
          {/* A locked lesson has no tabs, only its title. */}
          {!lesson && <h1 className="border-t border-slate-200 bg-background px-4 py-4 text-xl font-semibold text-slate-900 sm:text-2xl">{entry.title}</h1>}
        </article>
        {lesson && (
          <LessonTabs
            lessonId={entry.id}
            title={entry.title}
            description={description ? <div className="rich-text break-words rounded-xl bg-white p-4 text-[15px] leading-relaxed text-slate-800 sm:p-5" dangerouslySetInnerHTML={{ __html: description }} /> : null}
            resourceCount={resourceCount}
            resources={resourceCount ? <LessonAttachments lessonId={entry.id} /> : null}
            action={completeAction}
            showComments={!preview}
          />
        )}
      </main>

      <LessonPhoneBar prevHref={prevLesson ? `${hrefBase}/${prevLesson.id}` : null} nextHref={nextLesson ? `${hrefBase}/${nextLesson.id}` : null}>
        {completeAction}
      </LessonPhoneBar>

      <LessonAside>
        <CourseContentPanel courseId={course.id} courseTitle={course.title} sections={sections} currentId={entry.id} doneCount={data.doneCount} total={data.total} hrefBase={hrefBase} />
      </LessonAside>
    </div>
  );

  // The creator's preview sits under its own bar. A student's lesson page has this bar, on top of the page.
  const page = preview ? (
    body
  ) : (
    <>
      <LessonTopbar backHref={hrefBase} courseTitle={course.title} done={data.doneCount} total={data.total} />
      {body}
    </>
  );

  // Nothing is saved in a preview, so there is no progress to hold (a video that ends does nothing).
  if (preview) return page;
  return (
    <LessonProgressProvider key={entry.id} courseId={course.id} lessonId={entry.id} initialDone={entry.done}>
      {page}
    </LessonProgressProvider>
  );
}
