import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireModule } from "@/lib/auth";
import { syncVideoStatus } from "@/lib/bunny";
import { countUnreadComments } from "@/lib/comments";
import { countToReview } from "@/lib/assignments";
import { countUnanswered } from "@/lib/qna";
import { CourseEditor } from "@/components/courses/course-editor";

export const metadata = { title: "Edit course" };

export default async function EditCoursePage({ params }) {
  const { id } = await params;
  const { creator } = await requireModule("courses", `/dashboard/courses/${id}`);

  const [course, offers] = await Promise.all([
    db.course.findFirst({
      where: { id, creatorId: creator.id },
      include: {
        modules: {
          orderBy: { position: "asc" },
          include: { lessons: { orderBy: { position: "asc" }, include: { attachments: { orderBy: { position: "asc" } }, assignment: { select: { published: true, questions: true } } } } },
        },
        offerItems: { select: { offerId: true } },
      },
    }),
    db.offer.findMany({
      where: { creatorId: creator.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, status: true },
    }),
  ]);
  if (!course) notFound();
  const [unanswered, unreadComments, toReview] = await Promise.all([
    countUnanswered(creator.id, course.id),
    countUnreadComments(creator.id, course.id),
    countToReview(creator.id, course.id),
  ]);

  // Uploaded videos that were still processing when the creator left: ask Bunny again.
  const waiting = course.modules
    .flatMap((m) => m.lessons)
    .filter((l) => l.videoProvider === "BUNNY_STREAM" && l.videoRef && l.videoStatus === "PROCESSING");
  const fresh = new Map(await Promise.all(waiting.map(async (l) => [l.id, await syncVideoStatus(l.id, l.videoRef)])));

  const linked = new Set(course.offerItems.map((o) => o.offerId));
  // Archived offers can only be seen if the course is still linked to them.
  const visibleOffers = offers.filter((o) => o.status !== "ARCHIVED" || linked.has(o.id));

  return (
    <CourseEditor
      unanswered={unanswered}
      unreadComments={unreadComments}
      toReview={toReview}
      course={{
        id: course.id,
        title: course.title,
        description: course.description ?? "",
        thumbnail: course.thumbnail,
        durationMin: course.durationMin,
        status: course.status,
        dripType: course.dripType,
        offerIds: [...linked],
      }}
      modules={course.modules.map((m) => ({
        id: m.id,
        title: m.title,
        dripAfterDays: m.dripAfterDays,
        dripAt: m.dripAt ? m.dripAt.toISOString() : null,
        lessons: m.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          type: l.type,
          videoProvider: l.videoProvider,
          videoRef: l.videoRef,
          videoStatus: fresh.get(l.id) ?? l.videoStatus,
          linkUrl: l.linkUrl,
          contentHtml: l.contentHtml,
          description: l.description,
          hasFile: Boolean(l.filePath),
          fileName: l.fileName,
          fileSize: l.fileSize,
          fileMime: l.fileMime,
          isFreePreview: l.isFreePreview,
          assignment: l.assignment ? { published: l.assignment.published, questions: l.assignment.questions.length } : null,
          attachments: l.attachments.map((x) => ({ id: x.id, name: x.name, size: x.fileSize })),
        })),
      }))}
      offers={visibleOffers}
    />
  );
}
