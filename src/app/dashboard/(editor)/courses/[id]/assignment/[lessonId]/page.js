import { notFound } from "next/navigation";
import { requireModule } from "@/lib/auth";
import { editorData } from "@/lib/assignments";
import { AssignmentEditor } from "@/components/assignments/editor";

export const metadata = { title: "Edit assignment" };

export default async function AssignmentPage({ params }) {
  const { id, lessonId } = await params;
  const { creator } = await requireModule("courses", `/dashboard/courses/${id}/assignment/${lessonId}`);
  const data = await editorData({ creatorId: creator.id, lessonId });
  if (!data || data.courseId !== id) notFound();
  return <AssignmentEditor key={data.lessonId} data={data} />;
}
